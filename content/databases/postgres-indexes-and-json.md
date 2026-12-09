---
title: "PostgreSQL indexes, JSONB and full-text search"
summary: "Every PostgreSQL index type (B-tree, hash, GIN, GiST, SP-GiST, BRIN, bloom), partial, expression, covering and multicolumn indexes, JSONB operators and indexing, and tsvector full-text search with ranking."
parent: postgresql
order: 20
level: advanced
tags: [postgresql, indexes, jsonb, full-text-search]
updated: 2026-12-09
sources:
  - https://www.postgresql.org/docs/current/indexes.html
  - https://www.postgresql.org/docs/current/datatype-json.html
  - https://www.postgresql.org/docs/current/gin.html
  - https://www.postgresql.org/docs/current/textsearch.html
  - https://www.postgresql.org/docs/current/brin.html
---

## TL;DR

An **index** is a separate sorted or hashed structure that lets PostgreSQL find rows without scanning the whole table. Postgres ships several index types because no single structure fits every question: **B-tree** for equality and ranges, **GIN** for "contains" over arrays, JSONB and text, **GiST** and **SP-GiST** for geometry and nearest-neighbour, **BRIN** for huge naturally ordered tables, **hash** for equality only. JSONB plus GIN gives you document-style queries, and `tsvector` plus GIN gives you built-in full-text search.

## Explained simply

### The problem, before any jargon

PostgreSQL stores the rows of a table in no particular order, in fixed-size pages on disk (this storage is called the **heap**). If you ask for "orders of customer 42" and there is nothing else to help, Postgres must read every page and check every row. That is a **sequential scan**. On a table of 50 rows nobody notices. On a table of 200 million rows it can take minutes, and it competes with every other query for disk and memory.

An **index** is a second, separate structure, organised so that Postgres can jump straight to the matching rows. The catch is that different questions need differently shaped structures. "Customer 42" and "dates between March and May" need something sorted. "Which rows have the tag `urgent` inside a list?" or "which documents contain the word *fox*?" need something that looks inside a value. "Which shops are near this point?" needs something that understands space. That is why Postgres ships several index types, and why picking the right one matters.

### The picture to keep in your head

Think of a **library**, where the books on the shelves are the table rows.

- A **B-tree** (the default index) is the **catalogue sorted by title**. Because it is sorted, it answers "this exact title" and "every title from M to P", and it can hand you results already in order. It is a shallow tree, usually 3 or 4 levels even for hundreds of millions of rows, so a lookup takes only a few steps.
- A **GIN** index (Generalized Inverted Index) is the **subject index at the back of a book**: for each word, a list of every page where it appears. In Postgres, for each element inside a value (an array item, a JSON key or value, a word in a document), it lists the rows that contain it. Ideal for "contains" questions.
- A **GiST** index is a **map divided into regional boxes**: to find places near you, you only open the boxes that overlap your area. Used for geometry, ranges ("no two bookings for the same room may overlap") and nearest-neighbour search.
- A **BRIN** index (Block Range Index) is a **sign on each shelf** saying "books 1000 to 1099". If the books were shelved in order, you skip whole shelves. If they were shelved at random, every sign says "anything" and is useless. In Postgres it records only the minimum and maximum per group of pages, so it is tiny and suits huge, append-only tables ordered by time.
- A **partial index** is a catalogue of **only the books currently on loan**: it covers only rows matching a condition, so it is smaller and faster.

Each index entry points to a row's physical location, called a **TID** (tuple identifier: page number plus slot).

### Step by step: one query, with and without the right index

Take the `orders` table (`id`, `customer_id`, `status`, `total`, `created_at`) and the query the app runs most:

```sql
SELECT total FROM orders
WHERE customer_id = 42 AND status = 'open'
ORDER BY created_at DESC LIMIT 10;
```

**With no index:**

1. Postgres reads every heap page (sequential scan).
2. It keeps rows where `customer_id = 42` and `status = 'open'`.
3. It sorts those rows by `created_at`, newest first.
4. It returns the first 10. Almost all the work was reading rows it threw away.

**With this index:**

```sql
CREATE INDEX orders_open_by_customer
  ON orders (customer_id, created_at DESC)
  INCLUDE (total)
  WHERE status = 'open';
```

1. The index only contains open orders (the partial condition `WHERE status = 'open'`), so closed orders cost nothing.
2. Its entries are sorted by `customer_id` first, then by `created_at` newest first. Postgres walks down the tree to the first entry for customer 42.
3. The next entries are customer 42's open orders, already newest first, so no sort step is needed.
4. Each entry also carries `total`, thanks to `INCLUDE`. Every column the query needs is in the index, so Postgres can skip the heap entirely: an **Index Only Scan**.
5. It reads 10 entries and stops.

You confirm this with `EXPLAIN (ANALYZE, BUFFERS)`, which should show `Index Only Scan using orders_open_by_customer` and `Heap Fetches: 0`. If Heap Fetches is high, the table needs a `VACUUM`: Postgres must still check the heap for pages it has not yet confirmed are visible to everyone.

### Why column order in an index matters

A multicolumn B-tree is sorted like a phone book: by the first column, then by the second within it. An index on `(customer_id, created_at)` helps queries that filter on `customer_id`, or on `customer_id` plus `created_at`. It helps much less with a query on `created_at` alone, just as a phone book sorted by surname does not help you find everyone named "Anna". (PostgreSQL 18 added a **skip scan** that can sometimes do it anyway when the first column has few distinct values.) Rule of thumb: equality columns first, then the range or sort column.

### JSONB and searching inside values

Postgres can store JSON documents in a column. Use **jsonb**, a parsed binary form that can be indexed, rather than **json**, which stores raw text and reparses it every time. Then there are two ways to make JSON queries fast:

- A **GIN index on the whole column** answers containment questions such as `data @> '{"type":"click"}'` ("does this document contain this piece?").
- A **B-tree on one extracted field**, an **expression index** like `CREATE INDEX ON events ((data ->> 'user_id'))`, answers `WHERE data ->> 'user_id' = '42'` and ranges on that field.

They are not interchangeable: the GIN index does not help the `->>` equality query, and the expression index does not help containment. The query must match the index's shape.

### Full-text search in one paragraph

**Full-text search** matches by words, not exact strings. Postgres turns a document into a **tsvector**: a sorted list of normalised words (**lexemes**) with positions, so "The quick foxes" becomes `'fox':3 'quick':2` (the stop word "the" is dropped and "foxes" is reduced to "fox"). A search is turned into a **tsquery**, and the `@@` operator checks whether they match, with a GIN index on the tsvector making it fast. It does not tolerate typos and has a simpler ranking than dedicated search engines.

### How to spot it

- `EXPLAIN` shows `Seq Scan` on a big table for a query that returns few rows: a missing or unusable index.
- A query wraps the column in a function (`WHERE lower(email) = ...`): a plain index on `email` will not be used; build an expression index on `lower(email)`.
- `LIKE '%term%'` searches are slow: they need the `pg_trgm` extension with a GIN index.
- Writes are getting slower and many indexes show zero use in `pg_stat_user_indexes`: too many indexes; every one is updated on every write.
- A huge log table filtered by time: a BRIN index on `created_at` may be a few kilobytes instead of gigabytes.
- On a live production table, use `CREATE INDEX CONCURRENTLY`, otherwise the build blocks writes.

## Core idea

For the general idea of indexes and query plans, read [[backend/sql-indexes-queries]] first. This page goes into the PostgreSQL-specific menu. Versions: behaviour below is for PostgreSQL 16 to 18 unless noted.

### How an index is used

Postgres stores table rows in the **heap** (unordered pages). An index maps key values to **TIDs** (tuple identifiers: page number plus slot). The planner picks among:

- **Seq Scan**: read the whole heap. Best when you need a large fraction of rows.
- **Index Scan**: walk the index, then fetch each heap row.
- **Index Only Scan**: answer from the index alone, if all needed columns are in it and the **visibility map** says the pages are all-visible (kept current by VACUUM, see [[postgres-internals]]).
- **Bitmap Index Scan + Bitmap Heap Scan**: collect matching TIDs from one or more indexes into a bitmap, then read heap pages in physical order. This is how Postgres combines several indexes with AND/OR.

```mermaid
flowchart TD
  Q["WHERE clause"] --> P{"Planner estimates<br/>selectivity"}
  P -->|"most rows"| S["Seq Scan"]
  P -->|"few rows"| I["Index Scan"]
  P -->|"some rows or OR of indexes"| B["Bitmap scan"]
  P -->|"columns all in index"| O["Index Only Scan"]
```

### Index types

| Type | Structure | Operators it speeds up | Good for | Weak spots |
| --- | --- | --- | --- | --- |
| **B-tree** (default) | Balanced sorted tree | `< <= = >= >`, `BETWEEN`, `IN`, `LIKE 'abc%'` (with right collation or `text_pattern_ops`), `ORDER BY` | Almost everything scalar | Not for "contains" queries |
| **Hash** | Hash table | `=` only | Equality on long keys | No ranges, no ordering; WAL-logged only since PG 10 |
| **GIN** | Inverted index: value to list of rows | `@>`, `<@`, `?`, `&&`, `@@` | Arrays, JSONB, full text, trigrams | Slower writes, larger |
| **GiST** | Balanced tree of bounding "regions" | Overlap, containment, nearest neighbour `<->` | Geometry (PostGIS), ranges, exclusion constraints, text search | Lossy, needs recheck |
| **SP-GiST** | Space-partitioning trees (quad-tree, k-d tree, radix) | Point lookups, prefix search | Phone numbers, IP, points with uneven distribution | Narrower use |
| **BRIN** | Min/max summary per block range | `=`, `<`, `>` on correlated data | Append-only huge tables (logs, time series) | Useless if values are not physically ordered |
| **Bloom** (extension) | Bloom filter signature | `=` on many columns | Tables where any of many columns may be filtered | False positives, equality only |

#### B-tree

A **B-tree** keeps keys sorted in a shallow tree (usually 3 to 4 levels even for hundreds of millions of rows), so a lookup is `O(log n)` and range scans walk sibling leaf pages. Details worth knowing:

- **Multicolumn**: `(a, b, c)` is sorted by a, then b, then c. It helps queries that filter a leading prefix (`a`, `a,b`, `a,b,c`). Equality columns first, then the range column. PostgreSQL 18 added **skip scan** so a query on `b` alone can sometimes still use an `(a, b)` index when `a` has few distinct values; before 18 it could not do this efficiently.
- **Sort order**: `CREATE INDEX ON t (created_at DESC, id)` matches `ORDER BY created_at DESC, id` and avoids a sort.
- **Covering index**: `INCLUDE` adds payload columns that are stored in leaf pages but not used for searching, enabling index-only scans: `CREATE INDEX ON orders (customer_id) INCLUDE (total)`.
- **Unique indexes** enforce `UNIQUE` and primary keys. `NULLS NOT DISTINCT` (PG 15+) treats NULLs as equal.
- **Deduplication** (PG 13+) compresses duplicate keys, shrinking indexes on low-cardinality columns.

#### Hash

Only `=`. Since PG 10 they are crash-safe and replicated, but a B-tree is usually just as fast and also supports ranges, so hash is rarely worth it. A modest win: keys that are very long (URLs), because the index stores only the hash.

#### GIN (Generalized Inverted Index)

GIN stores, for each **element** inside a value, the list of rows containing it. Think of the index at the back of a book. It is the right tool when one column holds many things: array elements, JSONB keys and values, lexemes of a document, trigrams of a string.

- Writes are slower because one row insert updates many entries. GIN uses a **pending list** (`fastupdate`) to batch inserts, then merges it during VACUUM or when it exceeds `gin_pending_list_limit`.
- Operator classes matter: `jsonb_ops` (default, supports `@> ? ?| ?&`) versus `jsonb_path_ops` (only `@>` and jsonpath `@?`/`@@`, smaller and faster).
- `pg_trgm` + GIN speeds `LIKE '%foo%'`, `ILIKE` and similarity search.

#### GiST (Generalized Search Tree)

GiST is a framework: each internal node stores a **predicate** (for example a bounding box) that every child satisfies. Search descends into children whose predicate could match. It supports:

- Geometric types and PostGIS spatial queries (`&&` overlap, `ST_DWithin`).
- **Range types** and **exclusion constraints** such as "no two bookings for the same room may overlap".
- **Nearest neighbour** ordering with `ORDER BY location <-> point '(1,2)' LIMIT 5`.
- Full text (`tsvector`) too, though GIN is usually faster to query and GiST faster to update.

#### SP-GiST

Partitions the space into non-overlapping regions (quad-trees for 2-D points, k-d trees, radix trees for text prefixes). Strong where data clusters unevenly, such as IP ranges or prefix search.

#### BRIN (Block Range Index)

BRIN stores only the min and max for each group of pages (default 128). It is tiny (kilobytes for a table of hundreds of GB) and cheap to maintain, but works only when the column correlates with physical row order, like an append-only `created_at`. The planner then skips whole block ranges. Check correlation in `pg_stats.correlation`. PG 14+ added multi-minmax and bloom operator classes for less ordered data.

#### Bloom

The `bloom` extension builds one signature index over many columns so a query can filter by any combination of them with equality. It trades exactness (rechecks needed) for one small index instead of many.

### Specialised index forms

- **Partial index**: indexes only rows matching a predicate. Smaller, faster, and can enforce conditional uniqueness: `CREATE UNIQUE INDEX ON users (email) WHERE deleted_at IS NULL`. The query must include a condition that implies the predicate.
- **Expression index**: indexes a computed value: `CREATE INDEX ON users (lower(email))`. The query must use the same expression.
- **Covering index** (`INCLUDE`): described above.
- **Concurrent build**: `CREATE INDEX CONCURRENTLY` avoids blocking writes (takes longer, two table scans, can leave an `INVALID` index if it fails; drop and retry). `REINDEX CONCURRENTLY` (PG 12+) rebuilds bloated indexes.

### JSONB

Postgres has two JSON types. **json** stores the text verbatim (preserves whitespace, key order, duplicates) and reparses on every use. **jsonb** stores a decomposed binary form: no duplicate keys, no key order, supports indexing and is what you almost always want.

Key operators:

| Operator | Meaning | Example |
| --- | --- | --- |
| `->` | Get field as jsonb | `data -> 'address'` |
| `->>` | Get field as text | `data ->> 'email'` |
| `#>` / `#>>` | Get at path | `data #>> '{address,city}'` |
| `@>` | Left contains right | `data @> '{"plan":"pro"}'` |
| `?` / `?\|` / `?&` | Key exists / any / all | `data ? 'phone'` |
| `@?` / `@@` | jsonpath exists / predicate | `data @? '$.tags[*] ? (@ == "a")'` |
| `\|\|`, `-`, `#-` | Merge, delete key, delete path | `data - 'tmp'` |

PostgreSQL 17 added the SQL standard `JSON_TABLE`, `JSON_QUERY`, `JSON_VALUE`, and `JSON_EXISTS` functions, and 16 added `IS JSON` predicates.

Indexing JSONB, three approaches:

1. **GIN on the whole column** for containment: `CREATE INDEX ON events USING gin (data jsonb_path_ops)`. Serves `data @> '{"type":"click"}'`.
2. **B-tree expression index** on one hot field: `CREATE INDEX ON events ((data ->> 'user_id'))`. Serves `WHERE data ->> 'user_id' = '42'` plus ranges and sorting.
3. **Promote to a real column** (or a generated column) when a field is queried constantly, needs types, constraints or foreign keys.

### Full-text search

**Full-text search** matches documents by words rather than exact strings, handling stemming ("running" matches "run") and stop words. Building blocks:

- **tsvector**: a document reduced to sorted **lexemes** with positions: `to_tsvector('english', 'The quick foxes')` gives `'fox':3 'quick':2`.
- **tsquery**: a search expression with `&` (and), `|` (or), `!` (not), `<->` (followed by). Parsers: `to_tsquery`, `plainto_tsquery`, `phraseto_tsquery`, and `websearch_to_tsquery` (accepts Google-like syntax: quotes, `-`, `or`).
- **Match operator** `@@`, ranking with `ts_rank` or `ts_rank_cd`, highlighting with `ts_headline`, **weights** A-D via `setweight` so titles count more than bodies.
- **Configuration** (`'english'`, `'simple'`, etc.) selects the dictionary and stemmer.

Limits: no typo tolerance and no relevance model like BM25; for fuzzy and large-scale relevance use `pg_trgm` or a dedicated engine (see [[elasticsearch-opensearch]]). Vector similarity belongs to `pgvector` (see [[vector-databases-overview]]).

## Example

### 1. Choosing and verifying an index

```sql
CREATE TABLE orders (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  customer_id bigint NOT NULL,
  status      text   NOT NULL,
  total       numeric(10,2) NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);

-- Most queries: open orders for a customer, newest first.
CREATE INDEX orders_open_by_customer
  ON orders (customer_id, created_at DESC)
  INCLUDE (total)
  WHERE status = 'open';

EXPLAIN (ANALYZE, BUFFERS)
SELECT total FROM orders
WHERE customer_id = 42 AND status = 'open'
ORDER BY created_at DESC LIMIT 10;
-- Expected plan shape:
-- Limit
--   -> Index Only Scan using orders_open_by_customer on orders
--        Index Cond: (customer_id = 42)
--        Heap Fetches: 0   (after VACUUM sets the visibility map)
```

The partial predicate, sort order, and INCLUDE column all pay off: no sort, no heap access, and the index ignores closed orders.

### 2. JSONB with GIN and an expression index

```sql
CREATE TABLE events (id bigserial PRIMARY KEY, data jsonb NOT NULL);
CREATE INDEX events_data_gin ON events USING gin (data jsonb_path_ops);
CREATE INDEX events_user ON events ((data ->> 'user_id'));

INSERT INTO events (data) VALUES
 ('{"type":"click","user_id":"42","tags":["a","b"]}'),
 ('{"type":"view","user_id":"7","tags":["b"]}');

SELECT id FROM events WHERE data @> '{"type":"click"}';        -- uses GIN
SELECT id FROM events WHERE data ->> 'user_id' = '7';          -- uses B-tree expression index
SELECT id FROM events WHERE data @? '$.tags[*] ? (@ == "a")';  -- jsonpath, GIN-capable
-- Result of the first query: id = 1
```

### 3. Full-text search with ranking

```sql
ALTER TABLE articles ADD COLUMN search tsvector
  GENERATED ALWAYS AS (
    setweight(to_tsvector('english', coalesce(title,'')), 'A') ||
    setweight(to_tsvector('english', coalesce(body,'')),  'B')
  ) STORED;
CREATE INDEX articles_search ON articles USING gin (search);

SELECT id, title, ts_rank(search, q) AS rank
FROM articles, websearch_to_tsquery('english', '"index types" -mysql') AS q
WHERE search @@ q
ORDER BY rank DESC
LIMIT 10;
```

A stored generated column keeps the tsvector in sync automatically, which is simpler than a trigger.

## Pitfalls

- Indexing every column. Each index slows every INSERT/UPDATE/DELETE, uses memory and disk, and blocks HOT updates (heap-only tuples) when an indexed column changes. Check `pg_stat_user_indexes.idx_scan` and drop unused ones.
- Wrong column order in multicolumn B-trees. `(b, a)` does not serve a query on `a` alone (except via PG 18 skip scan in limited cases). Put equality columns before range columns.
- Function on the indexed column in the query (`WHERE lower(email) = ...` or `WHERE created_at::date = ...`) bypasses a plain index; build an expression index or rewrite as a range.
- `LIKE 'abc%'` on a non-C collation does not use a plain B-tree; use `text_pattern_ops`. `LIKE '%abc'` needs `pg_trgm` GIN.
- Using BRIN on randomly ordered data, or GIN where B-tree on one extracted field would do.
- Storing everything in one JSONB blob. You lose types, foreign keys, cheap statistics (the planner has few stats about keys inside jsonb), and updates rewrite the whole value (TOAST).
- `CREATE INDEX` without `CONCURRENTLY` on a live table takes a lock that blocks writes. A failed concurrent build leaves an invalid index.
- Stale statistics or an index-only scan with a never-vacuumed table shows large `Heap Fetches`. Run `ANALYZE`/`VACUUM`.

> **Note:** JSONB containment (`@>`) with a GIN `jsonb_path_ops` index is the fast path. `data ->> 'x' = 'y'` does not use that GIN index; it needs its own expression index.

## Revision questions

<details>
<summary>When would you choose GIN over B-tree, and what is the write cost?</summary>

Use GIN when a single column holds multiple searchable elements (arrays, JSONB, tsvector, trigrams) and queries ask "contains". It is an inverted index from element to rows. Writes are costlier because one row touches many entries; the pending list batches this, and GIN indexes are larger than B-trees.

</details>

<details>
<summary>Why might PostgreSQL ignore an index you created?</summary>

The query may fetch a large fraction of rows (seq scan is cheaper), statistics are stale, the predicate does not match the index (function on the column, wrong operator class, partial index condition not implied, wrong column order), or types mismatch causing an implicit cast. Check with `EXPLAIN (ANALYZE, BUFFERS)` and `ANALYZE` the table.

</details>

<details>
<summary>What is the difference between json and jsonb, and how do you index jsonb?</summary>

json stores raw text and reparses it; jsonb stores a binary decomposed form without duplicate keys or key order and supports indexing. Index with GIN (`jsonb_ops` or smaller `jsonb_path_ops`) for containment and key existence, or a B-tree on an expression such as `(data ->> 'user_id')` for a specific field.

</details>

<details>
<summary>What is a covering index and when does an Index Only Scan really avoid the heap?</summary>

A covering index includes all columns a query needs (via key columns or `INCLUDE`). An Index Only Scan still checks the visibility map; for pages not marked all-visible it fetches the heap tuple. So VACUUM frequency determines whether `Heap Fetches` is near zero.

</details>

<details>
<summary>When is BRIN a good choice?</summary>

For very large tables where the indexed column correlates with physical order, such as append-only timestamps or monotonic IDs. It stores min/max per block range, so it is tiny and cheap to maintain, and lets the planner skip block ranges. It performs poorly if values are scattered.

</details>

<details>
<summary>How does PostgreSQL full-text search work and what are its limits?</summary>

Documents become tsvectors (stemmed lexemes with positions), queries become tsqueries, and `@@` matches them, accelerated by a GIN index. Ranking uses `ts_rank` and weights. It lacks typo tolerance and BM25-style relevance, so for fuzzy or large-scale relevance use `pg_trgm` or a search engine.

</details>

## Related

- [[postgresql]] for the broader PostgreSQL tour
- [[postgres-internals]] for MVCC, VACUUM and the visibility map that index-only scans depend on
- [[backend/sql-indexes-queries]] for index fundamentals and reading query plans
- [[dbms/indexing-structures]] for how B-trees and hash indexes work at the storage level
- [[postgres-scaling]] for partitioning and replication
- [[elasticsearch-opensearch]] for dedicated search engines
- [[vector-databases-overview]] for pgvector and similarity search
