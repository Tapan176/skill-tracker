---
title: "Indexing: B+ trees, hash and bitmap indexes"
summary: "How database indexes work internally: B+ tree structure and operations, clustered vs non-clustered, dense vs sparse, covering, composite and partial indexes, hash and bitmap indexes, specialised types, and when indexes hurt."
parent: null
order: 90
level: intermediate
tags: [dbms, indexing, b-tree, hash-index]
updated: 2026-12-09
sources:
  - https://www.postgresql.org/docs/current/indexes-types.html
  - https://dev.mysql.com/doc/refman/8.4/en/innodb-index-types.html
  - https://use-the-index-luke.com/
  - https://www.postgresql.org/docs/current/indexes-multicolumn.html
  - https://www.postgresql.org/docs/current/btree.html
---

## TL;DR

An **index** is a separate, sorted (or hashed) structure that maps column values to row locations so the database can find rows without scanning the whole table. The workhorse is the **B+ tree**: a shallow, wide, balanced tree where all entries live in linked leaf pages, giving O(log N) point lookups and efficient range scans. Hash, bitmap, GIN, GiST, BRIN and other types exist for narrower jobs. Every index speeds up some reads and slows down every write, so you index for your actual queries, not for everything.

## Explained simply

### The problem, before any jargon

A database table is stored on disk as a pile of fixed-size blocks called **pages** (8 KB each in PostgreSQL, 16 KB in MySQL's InnoDB). If rows sit in those pages in no particular order (a **heap**), then the only way to answer "give me order 42" is to read every page and check every row. That is a **full table scan**, and on a big table it means thousands of page reads for one row.

An **index** fixes this. It is a separate structure that keeps one or more columns' values in searchable order, each with the location of its row. The catch: every time you insert, delete or change a row, every index on that table must be updated too. So an index makes some reads much cheaper and every write a little more expensive.

### The picture to keep in your head

Think of a big library with a card catalogue.

- The shelves of books are the **table**.
- The catalogue is the **index**. It is sorted by the **search key** (the column you index, such as author surname), and each card holds the key plus a shelf location. In a database that location is called a **RID** (record id: page number plus slot) or, in InnoDB, the row's primary key.
- The catalogue is too big to scan card by card, so it has drawer labels ("A to F", "G to M") and, inside each drawer, divider tabs. That multi-level guide is a **B+ tree**. The labels and tabs are **internal nodes**: they only tell you which way to go. The cards themselves are in the **leaf nodes**, and the drawers are arranged so you can slide from the end of one drawer straight into the next (the leaves are **linked**).
- How many tabs fit in one drawer is the **fan-out**. With hundreds of tabs per level, even an enormous catalogue needs only three or four levels.
- If the library instead shelved the books themselves alphabetically by author, the shelves would be their own catalogue. That is a **clustered index**: the rows live in the index's leaves, in key order. A table can have only one, because books can only stand in one order. Every other catalogue is **non-clustered** (also called secondary).

Where the analogy breaks: a printed catalogue never changes, while a B+ tree reorganises itself as rows arrive (see below).

### Step by step: finding a row and a range

Take a small B+ tree with a root page holding separators `50 | 90`, three internal pages, and leaves like these:

| Page | Contents |
| --- | --- |
| Root | 50, 90 |
| Internal I1 (keys below 50) | 20, 35 |
| Leaf L1 | 5, 10, 18 |
| Leaf L2 | 20, 25, 30 |
| Leaf L3 | 35, 40, 48 |
| Leaf L4 | 50, 55, 58 |

**Point lookup: find key 40.**

1. Read the root. 40 is less than 50, so follow the first child, I1. (1 page read)
2. Read I1. 40 is at least 35, so follow the third child, L3. (2 page reads)
3. Read L3 and search it: 40 is there, with its row location. (3 page reads)

Three page reads, the same for any key, because all leaves sit at the same depth.

**Range scan: keys between 30 and 55.**

1. Search for the lower bound 30 exactly as above: root, I1 (30 is between 20 and 35, so the second child), L2. Collect 30.
2. Follow the leaf's "next" pointer to L3. Collect 35, 40, 48.
3. Follow "next" to L4. Collect 50, 55. The next key, 58, is above 55, so stop.

Result: 30, 35, 40, 48, 50, 55. The tree was only climbed once; the rest was a sideways walk along the leaf chain. That sideways walk is why B+ trees are so good at ranges and `ORDER BY`.

**Why it stays shallow.** With an 8 KB page and about 16 bytes per separator entry, one internal page holds roughly 500 children. Three levels reach about 50 million keys, so a lookup in a 50-million-row table touches about 3 pages, and the top two are usually already cached in memory. A plain binary search tree over the same data would need about 26 levels, each potentially a separate disk read.

### How the tree grows when you insert

When a new key arrives, the database finds the leaf where it belongs. If the leaf has room, the key goes in, in sorted order. If the leaf is full, it **splits** into two half-full leaves and a copy of the first key of the new right-hand leaf is added to the parent as a new separator. If the parent is now full, it splits as well. Only when the root splits does the tree get one level taller, which is exactly why all leaves always stay at the same depth.

This explains a practical rule: keys that always increase (auto-increment ids, timestamps) are added at the right-hand edge and split cheaply, while random keys (such as UUIDv4) land all over the tree, causing many splits and half-empty pages.

### Other shapes of index, one sentence each

- **Composite index** on `(a, b, c)`: sorted by `a`, then by `b` within equal `a`, like a phone book sorted by surname then first name. It helps searches that start from the left (`a`, or `a` and `b`) but not a search on `b` alone, just as a phone book cannot list every "John".
- **Covering index**: contains every column a query needs, so the database never has to visit the table at all.
- **Partial index**: only indexes rows matching a condition, such as orders with `status = 'pending'`, so it stays tiny.
- **Hash index**: runs the key through a hash function and jumps straight to a bucket, like a coat check ticket. Very fast for "equals", useless for "between", because hashing destroys order.
- **Bitmap index**: for each distinct value, a row of bits (one per table row) saying yes or no. Combining conditions becomes a bitwise AND of two rows of bits. Great for low-variety columns in read-heavy analytics, poor under many concurrent writes.

### When an index does not help

An index is skipped (correctly) when a condition matches a large share of the table (roughly more than 5 to 20% of rows), when the table is only a page or two, or when the query wraps the column in a function (`date(created_at) = ...`) or starts a pattern with a wildcard (`LIKE '%abc'`). On write-heavy tables, every extra index adds work to every insert.

### How you will use this

- Read a query plan (`EXPLAIN`): `Seq Scan` means a full read, `Index Scan` or `Index Only Scan` means the index was used.
- When a query filters on one column and sorts by another, think "equality column first, range or sort column last" for a composite index.
- Pick time-ordered ids (sequential, or UUIDv7) for primary keys on clustered tables.
- Before adding an index, ask which exact queries it serves and how much write traffic the table gets.
- Reach for hash only for pure equality lookups, and bitmap only in analytics systems.

## Core idea

This topic goes deeper on the data structures. For the practical "which index do I create for this query" view, see [[backend/sql-indexes-queries]]; for how pages and the buffer pool work, see [[storage-and-pages]].

### Why indexes exist

A table stored as a **heap** (rows in no particular order) answers `WHERE id = 42` by reading every page: a **full table scan**, O(N) page reads. An index trades extra storage and write cost for a much cheaper search. Vocabulary:

- **Search key**: the column(s) the index is built on. Not the same as a primary key, although the two often coincide.
- **Index entry** (or **data entry**): a pair of search-key value and a pointer to the row, called a **RID** (record id: page number plus slot) or, in some engines, the primary key value.
- **Selectivity**: the fraction of rows a predicate matches. Low selectivity (matches few rows, such as an email address) makes an index valuable; a boolean column matching half the table does not.
- **Fan-out**: the number of children per internal tree node. High fan-out means a shallow tree.

### Dense vs sparse, primary vs secondary (the classic taxonomy)

Textbooks classify indexes along a few axes:

| Axis | Option A | Option B |
| --- | --- | --- |
| Entry coverage | **Dense**: one entry per row | **Sparse**: one entry per data page (needs the data sorted on the key) |
| Data order | **Clustered / primary**: table rows are physically ordered by the key | **Non-clustered / secondary**: table order is unrelated to the key |
| Key type | **Unique**: at most one row per key | **Non-unique**: duplicates allowed |
| Levels | **Single-level**: one sorted index file | **Multi-level**: an index over the index (this is what a B+ tree generalises) |

A sparse index is only possible on a sorted file (**ISAM**, indexed sequential access method, is the old static form: fixed index levels over a sorted file, with overflow pages when inserts arrive, which degrades over time). A B+ tree is the dynamic, self-balancing replacement for ISAM.

### B+ tree structure

A **B+ tree** is a balanced search tree designed for disk pages. Each node is one page (typically 8 KB in PostgreSQL, 16 KB in InnoDB).

- **Internal nodes** hold sorted separator keys and child pointers. They only guide the search.
- **Leaf nodes** hold the actual index entries (key plus RID or row) in sorted order, and are chained in a **doubly linked list** so range scans walk sideways without going back up the tree.
- **All leaves are at the same depth**, so every lookup costs the same number of page reads.
- Every node except the root is at least about half full (the **order** or minimum occupancy invariant).

Contrast with a plain **B-tree**, where internal nodes also store data entries. B+ trees put data only in leaves, so internal nodes are smaller, fan-out is higher and the tree is shallower. Almost every database "B-tree index" is actually a B+ tree (PostgreSQL's is a Lehman-Yao B-tree variant with right-sibling links; InnoDB's clustered index is a B+ tree).

```mermaid
flowchart TD
  R["Root: 50 | 90"]
  I1["Internal: 20 | 35"]
  I2["Internal: 60 | 75"]
  I3["Internal: 100 | 120"]
  L1["Leaf: 5 10 18"]
  L2["Leaf: 20 25 30"]
  L3["Leaf: 35 40 48"]
  L4["Leaf: 50 55 58"]
  R --> I1
  R --> I2
  R --> I3
  I1 --> L1
  I1 --> L2
  I1 --> L3
  I2 --> L4
  L1 -. next .-> L2
  L2 -. next .-> L3
  L3 -. next .-> L4
```

### How deep is a B+ tree? (the number to remember)

Suppose a page is 8 KB and each internal entry (key plus pointer) takes about 16 bytes: fan-out is roughly 500. Then:

| Levels | Approx. keys reachable (fan-out 500, leaf holds 200 entries) |
| --- | --- |
| 1 (root is leaf) | 200 |
| 2 | 100,000 |
| 3 | 50 million |
| 4 | 25 billion |

So a point lookup in a 50-million-row table touches about 3 pages, and the root plus second level are almost always cached in the buffer pool, so you pay roughly 1 real disk read. These are illustrative orders of magnitude; real fan-out depends on key size and fill factor.

### B+ tree operations

**Search** (equality): start at the root, binary-search the separator keys, follow the child pointer, repeat until a leaf, binary-search the leaf. Cost: O(log_F N) page reads where F is fan-out.

**Range scan** (`BETWEEN 30 AND 55`): search for the lower bound (30), then follow leaf next-pointers until a key exceeds 55. Cost: O(log_F N + pages in range). This is why B+ trees beat hash indexes for ranges and `ORDER BY`.

**Insert**:

1. Search for the leaf where the key belongs.
2. If the leaf has room, insert in sorted position. Done.
3. If the leaf is full, **split** it into two half-full leaves and push the **middle key** (a copy in a B+ tree, since data stays in leaves) up into the parent.
4. If the parent is full, split it too (the middle key moves up, not copied). Splits can cascade to the root; splitting the root creates a new root and the tree grows one level taller. This is the only way height increases, which is why the tree stays balanced.

**Delete**:

1. Search for the leaf and remove the entry.
2. If the leaf drops below half full, try to **redistribute** (borrow an entry from a sibling and update the parent separator), otherwise **merge** with a sibling and remove a separator from the parent. Merges can cascade and shrink the tree.
3. Many production engines are lazy: PostgreSQL only removes empty pages and never merges half-empty ones eagerly, relying on `REINDEX` or `VACUUM` to reclaim space. This is why indexes **bloat** after heavy deletes.

**Bulk loading**: building an index from a sorted batch (`CREATE INDEX` on existing data) sorts the data and fills leaves left to right at a chosen **fill factor** (for example 90%), then builds upper levels bottom-up. This is far faster and produces tighter trees than inserting rows one at a time.

**Page splits and random keys**: appending monotonically increasing keys (auto-increment ids, timestamps) fills the right-most leaf and splits cheaply, leaving pages nearly full. Random keys (UUIDv4) insert all over the tree, causing many splits, half-empty pages and poor cache locality. UUIDv7 (time-ordered) restores locality.

### Clustered vs non-clustered

- **Clustered index**: the table's rows themselves are stored in the leaf pages of the B+ tree, ordered by the clustering key. There can be only one per table. In **InnoDB** (MySQL) the primary key is always the clustered index; if you declare none, InnoDB picks the first unique non-null index or creates a hidden 6-byte row id. In SQL Server you choose which index is clustered (default: the primary key). A lookup by the clustering key reaches the full row directly in the leaf.
- **Non-clustered (secondary) index**: a separate B+ tree whose leaves hold key plus a locator. In InnoDB the locator is the **primary key value**, so a secondary lookup does two tree traversals (secondary, then clustered): a **bookmark lookup**. In PostgreSQL there is no clustered index at all: the table is always a heap and every index points to a **TID** (page, offset) in the heap. PostgreSQL's `CLUSTER` command rewrites the table once in index order but does not maintain that order afterwards.

| Property | Clustered (InnoDB PK) | Heap + secondary (PostgreSQL) |
| --- | --- | --- |
| Row storage | In primary key order, inside the tree | Unordered heap pages |
| Range scan on PK | Sequential leaf reads, excellent | Index scan with random heap reads, unless table is correlated |
| Secondary lookup | Index, then PK tree (two traversals) | Index, then one heap fetch |
| Row move on update of key | Row relocates in tree | New tuple version; indexes updated unless HOT |
| Wide PK cost | Copied into every secondary index | Not applicable (TID is 6 bytes) |

### Composite indexes and the leftmost-prefix rule

A **composite** (multi-column) index sorts by the first column, then by the second within equal first values, and so on, like a phone book sorted by last name then first name. Therefore an index on `(a, b, c)` helps queries that constrain:

- `a`; `a, b`; `a, b, c`: yes (leftmost prefixes).
- `b` alone or `c` alone, or `b, c`: generally no (no ordering on `b` across different `a`). Some engines can do an **index skip scan** if `a` has few distinct values (Oracle does; PostgreSQL 18 added skip scan for B-tree; MySQL 8.0 has a related feature for range conditions).
- `a = 1 AND b > 5 AND c = 3`: uses the index for `a` and the range on `b`, but `c` cannot narrow the range after a range column; it can only be filtered inside the scanned range.

Rule of thumb for column order: equality columns first, then the range or sort column, and among equality columns put the most selective first only if all are always used (otherwise put the most commonly used first).

An index on `(a, b)` can also serve `ORDER BY a, b` and `ORDER BY a` with no sort step, and `ORDER BY a DESC, b DESC` by scanning backwards. Mixed directions (`a ASC, b DESC`) need an index declared that way.

### Covering indexes and index-only scans

A **covering index** contains every column a query needs, so the database never visits the table. With `CREATE INDEX ... ON orders (customer_id) INCLUDE (total)` (PostgreSQL 11+, SQL Server), the `INCLUDE` columns are stored in leaves but not used for ordering. In InnoDB a secondary index implicitly includes the primary key columns, so `SELECT id FROM t WHERE email = ?` is covered by an index on `email`. PostgreSQL index-only scans also need the **visibility map** to show the page is all-visible, otherwise it still visits the heap.

### Partial, expression and unique indexes

- **Partial (filtered) index**: indexes only rows matching a predicate: `CREATE INDEX ON orders (created_at) WHERE status = 'pending'`. Tiny and fast when queries target a small subset. PostgreSQL, SQL Server, SQLite support it; MySQL does not.
- **Expression (functional) index**: indexes a computed value: `CREATE INDEX ON users (lower(email))`. The query must use the same expression. MySQL 8.0.13+ supports functional key parts.
- **Unique index**: enforces uniqueness; this is how `UNIQUE` and `PRIMARY KEY` constraints are implemented.
- **Descending, multi-null, collation**: ordering details such as `NULLS FIRST` and collation affect whether an index matches an `ORDER BY`.

### Hash indexes

A **hash index** applies a hash function to the key and stores entries in **buckets**. A lookup computes `h(key)` and goes to the bucket: O(1) expected for equality. It cannot do ranges, ordering or prefix matching, because hashing destroys order. Variants:

- **Static hashing**: fixed number of buckets with overflow chains. Degrades as data grows.
- **Extendible hashing**: a directory of bucket pointers indexed by the first d bits of the hash; when a bucket overflows only that bucket splits, and the directory doubles only when needed. No full rehash, at the cost of one directory indirection.
- **Linear hashing**: buckets split in a fixed round-robin order (not necessarily the overflowing one) controlled by a split pointer and no directory. Smooth growth with overflow chains. PostgreSQL's hash index is a linear-hashing design.

In practice: PostgreSQL hash indexes became crash-safe and WAL-logged in version 10 and are useful for long keys with equality-only lookups. InnoDB has no user-visible hash index but builds an **adaptive hash index** in memory over hot B+ tree pages. The MEMORY engine supports hash. B+ trees cover equality well enough that hash indexes are rare in OLTP schemas.

### Bitmap indexes

A **bitmap index** keeps, for each distinct value of a column, a bit vector with one bit per row (1 if the row has that value). `gender = 'F' AND region = 'EU'` becomes a fast bitwise AND of two vectors. Bitmaps are compressed (run-length encoding, Roaring bitmaps). They shine for **low-cardinality** columns in read-mostly **data warehouses** (Oracle, Druid, ClickHouse skip indexes, Pilosa) because combining many predicates is cheap. They are poor in OLTP: updating a row can lock a whole range of the bitmap, so concurrent writes serialise (Oracle documents this).

Do not confuse with PostgreSQL's **bitmap index scan**: that is not an index type but an executor technique. It scans one or more ordinary indexes, builds an in-memory bitmap of matching heap pages, ANDs/ORs bitmaps from several indexes, then reads heap pages in physical order.

### Specialised index types

| Type | Structure | Good for | Engines |
| --- | --- | --- | --- |
| **GIN** (generalised inverted index) | key to posting list of row ids | Arrays, JSONB containment, full-text search (`tsvector`) | PostgreSQL |
| **GiST** (generalised search tree) | balanced tree with user-defined predicates | Geometry, ranges, nearest-neighbour, exclusion constraints | PostgreSQL |
| **SP-GiST** | space-partitioned trees (quad-tree, trie, k-d) | Non-balanced partitioned data, IP prefixes | PostgreSQL |
| **BRIN** (block range index) | min/max summary per range of pages | Huge append-only tables whose column correlates with physical order (timestamps) | PostgreSQL |
| **R-tree** | bounding boxes nested in a tree | Spatial data | SQLite, MySQL SPATIAL |
| **Full-text / inverted** | term to documents | Text search | MySQL FULLTEXT, Elasticsearch |
| **Bloom index** | bloom filter over many columns | Equality on arbitrary column combinations | PostgreSQL extension |
| **Vector (HNSW, IVFFlat)** | graph or clustered centroids | Approximate nearest neighbour embeddings | pgvector |

For GIN, GiST and BRIN details in PostgreSQL see [[databases/postgres-indexes-and-json]]. Write-optimised tree alternatives are in [[lsm-trees]].

### When indexes hurt

- **Write amplification**: every `INSERT` and `DELETE` updates every index; an `UPDATE` of an indexed column updates that index. A table with 10 indexes does roughly 11 writes per insert plus WAL for each.
- **Storage**: indexes can exceed the table size.
- **Low selectivity**: if a predicate matches more than roughly 5 to 20% of rows, a sequential scan is cheaper than index lookups with random I/O; the optimiser will correctly ignore the index.
- **Small tables**: a table that fits in a page or two is faster to scan.
- **Wrong shape**: a leading wildcard (`LIKE '%abc'`), a function on the column (`WHERE date(created_at) = ...`), an implicit type cast, or `OR` across different columns can all stop an index being used.
- **Stale statistics**: the planner picks plans from statistics; see [[query-processing]].

## Example

### 1. Seeing an index change the plan (PostgreSQL 16+)

```sql
CREATE TABLE orders (
  id          bigserial PRIMARY KEY,
  customer_id int  NOT NULL,
  status      text NOT NULL,
  total       numeric(10,2) NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);
-- Load illustrative data: 1 million rows
INSERT INTO orders (customer_id, status, total, created_at)
SELECT (random()*50000)::int,
       (ARRAY['pending','paid','shipped','cancelled'])[1 + (random()*3)::int],
       (random()*500)::numeric(10,2),
       now() - (random()*365 || ' days')::interval
FROM generate_series(1, 1000000);
ANALYZE orders;

EXPLAIN (ANALYZE, BUFFERS) SELECT * FROM orders WHERE customer_id = 777;
-- Seq Scan on orders  (cost=0.00..21500.00 rows=20 ...)   reads every page

CREATE INDEX idx_orders_customer ON orders (customer_id);
EXPLAIN (ANALYZE, BUFFERS) SELECT * FROM orders WHERE customer_id = 777;
-- Bitmap Heap Scan on orders -> Bitmap Index Scan on idx_orders_customer
-- (typically 20 rows found by reading a handful of pages)
```

The exact costs differ per machine; the point is that the plan flips from `Seq Scan` to an index-based scan and `Buffers: shared hit/read` drops from thousands of pages to a few dozen.

### 2. Composite, covering and partial in one schema

```sql
-- Serves WHERE customer_id = ? ORDER BY created_at DESC LIMIT 10 with no sort
CREATE INDEX idx_orders_cust_created ON orders (customer_id, created_at DESC);

-- Covering: SELECT customer_id, total FROM orders WHERE customer_id = ?
CREATE INDEX idx_orders_cust_cover ON orders (customer_id) INCLUDE (total);

-- Partial: tiny index just for the work queue
CREATE INDEX idx_orders_pending ON orders (created_at) WHERE status = 'pending';

EXPLAIN SELECT customer_id, total FROM orders WHERE customer_id = 777;
-- Index Only Scan using idx_orders_cust_cover   (after VACUUM sets the visibility map)
```

### 3. A toy B+ tree insert with leaf split (Python)

```python
import bisect

ORDER = 4  # max keys per node

class Leaf:
    def __init__(self):
        self.keys, self.next = [], None

class Internal:
    def __init__(self):
        self.keys, self.children = [], []

def insert(node, key):
    """Return (promoted_key, new_right_node) if node split, else None."""
    if isinstance(node, Leaf):
        bisect.insort(node.keys, key)
        if len(node.keys) <= ORDER:
            return None
        mid = len(node.keys) // 2
        right = Leaf()
        right.keys, node.keys = node.keys[mid:], node.keys[:mid]
        right.next, node.next = node.next, right      # keep leaf chain
        return right.keys[0], right                   # B+ tree: key is COPIED up
    i = bisect.bisect_right(node.keys, key)
    split = insert(node.children[i], key)
    if split is None:
        return None
    promoted, right = split
    node.keys.insert(i, promoted)
    node.children.insert(i + 1, right)
    if len(node.keys) <= ORDER:
        return None
    mid = len(node.keys) // 2
    up = node.keys[mid]                               # internal split: key MOVES up
    new = Internal()
    new.keys, node.keys = node.keys[mid + 1:], node.keys[:mid]
    new.children, node.children = node.children[mid + 1:], node.children[:mid + 1]
    return up, new

root = Leaf()
for k in [10, 20, 5, 6, 12, 30, 7, 17]:
    s = insert(root, k)
    if s:                                             # root split: tree grows
        newroot = Internal()
        newroot.keys, newroot.children = [s[0]], [root, s[1]]
        root = newroot
print(root.keys)   # [7, 12] style separators; leaves hold the sorted data
```

Complexity: each insert is O(log N) node visits; a split is O(ORDER) work and splits are amortised rare.

## Pitfalls

- **Index everything**: every extra index taxes each write and consumes memory that could cache data. Drop unused indexes (`pg_stat_user_indexes.idx_scan = 0`, MySQL `sys.schema_unused_indexes`).
- **Wrong column order**: `(status, created_at)` and `(created_at, status)` serve different queries. Order by equality first, range or sort last.
- **Function or cast on the indexed column**: `WHERE lower(email) = ?` needs an expression index; `WHERE varchar_col = 123` can force a cast and a scan.
- **Low-cardinality B+ tree index**: an index on a boolean rarely helps; use a partial index on the rare value or a bitmap approach in a warehouse.
- **Random primary keys on clustered tables**: UUIDv4 as an InnoDB primary key causes page splits and fragmentation and bloats every secondary index; prefer sequential or time-ordered ids.
- **Assuming "index exists" means "index used"**: the planner decides by cost; check `EXPLAIN`.
- **Ignoring bloat and fill factor**: heavy delete or update churn leaves sparse pages; schedule `REINDEX CONCURRENTLY` (PostgreSQL) or `OPTIMIZE TABLE` (MySQL) when measured bloat is high.
- **Treating hash as a faster B+ tree**: it cannot do ranges, sorting or prefix lookups.

> **Note:** "Clustered" and "covering" are about different things. Clustered is where the rows live; covering is whether an index alone answers a query. In InnoDB every secondary index is automatically covering for the primary key columns.

## Revision questions

<details>
<summary>Why do databases use B+ trees instead of binary search trees or plain B-trees?</summary>

Disk is read in pages, so you want few levels: a B+ tree node is a page with hundreds of children, so a billion rows need only 3 to 4 levels. Keeping data only in leaves makes internal nodes small (higher fan-out), and chaining leaves makes range scans sequential. Binary trees would need about 30 random reads for a billion rows.

</details>

<details>
<summary>Explain a B+ tree leaf split during insert and how the tree gains height.</summary>

When a leaf overflows, split it into two roughly half-full leaves and copy the first key of the right leaf into the parent as a separator. If the parent then overflows it splits as well, and its middle key moves up. If the root splits, a new root with one key and two children is created, which is the only way height increases, so all leaves always stay at the same depth.

</details>

<details>
<summary>What is the difference between clustered and non-clustered indexes, and how does it differ in InnoDB and PostgreSQL?</summary>

A clustered index stores the table rows in the leaf pages, in key order; only one per table. InnoDB always clusters on the primary key, and secondary indexes store the primary key as their pointer, so a secondary lookup traverses two trees. PostgreSQL has no maintained clustered index: tables are heaps and all indexes point to heap TIDs; `CLUSTER` is a one-time physical reorder.

</details>

<details>
<summary>You have an index on (a, b, c). Which of these queries can use it effectively: a=1; b=2; a=1 AND c=3; a=1 AND b>5 AND c=3?</summary>

`a=1` yes. `b=2` no (unless the engine supports skip scan). `a=1 AND c=3` uses the index only for `a`; `c` is filtered within the `a=1` range. `a=1 AND b>5 AND c=3` uses `a` and the `b` range; `c` cannot narrow the search after a range column, so it is filtered while scanning. This is the leftmost-prefix rule.

</details>

<details>
<summary>When is a hash index better than a B+ tree, and when is a bitmap index appropriate?</summary>

Hash: equality-only lookups on keys where O(1) matters and no range or order is needed (and in-memory structures such as hash joins or adaptive hash indexes). Bitmap: low-cardinality columns in read-heavy analytics where many predicates are combined with AND/OR; it is a poor fit for OLTP because concurrent updates contend on the bitmap segments.

</details>

<details>
<summary>What is a covering index and why can it make a query much faster?</summary>

It contains all columns the query reads, so the engine answers from the index alone (index-only scan) without fetching table rows, avoiding random heap or clustered-index lookups. In PostgreSQL use `INCLUDE` for payload columns, and keep the visibility map fresh with vacuum so the heap need not be consulted.

</details>

## Related

- [[backend/sql-indexes-queries]] for the practical index design checklist
- [[storage-and-pages]] for pages, heaps and the buffer pool that indexes sit on
- [[lsm-trees]] for the write-optimised alternative to B+ trees
- [[query-processing]] for how the optimiser chooses between scans and index paths
- [[databases/postgres-indexes-and-json]] for GIN, GiST and BRIN in PostgreSQL
- [[recovery-and-wal]] for how index changes are logged
- [[concurrency-control]] for latching and locking inside index structures
