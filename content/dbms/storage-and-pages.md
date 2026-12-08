---
title: "Storage: pages, heaps and buffer pools"
summary: "How a database lays data out on disk and moves it through memory: pages, slotted page layout, heap, sorted and hashed files, record formats, the buffer pool and replacement policies, and row versus column storage."
parent: null
order: 80
level: advanced
tags: [dbms, storage, buffer-pool, pages]
updated: 2026-12-08
sources:
  - https://www.postgresql.org/docs/current/storage-page-layout.html
  - https://www.postgresql.org/docs/current/storage-toast.html
  - https://dev.mysql.com/doc/refman/8.4/en/innodb-buffer-pool.html
  - https://dev.mysql.com/doc/refman/8.4/en/innodb-physical-structure.html
  - https://www.postgresql.org/docs/current/pgbuffercache.html
  - https://www.cs.cmu.edu/~pavlo/courses/fall2024/
---

## TL;DR

Databases do not read single rows from disk; they read fixed-size **pages** (typically 4 to 16 KB, 8 KB in PostgreSQL, 16 KB in InnoDB). Rows live inside pages using a **slotted page** layout, pages are organized into **files** (heap, sorted or hashed), and a **buffer pool** caches hot pages in memory with a **replacement policy** such as LRU or clock. **Row stores** keep whole rows together for OLTP; **column stores** keep each column together for analytics.

## Core idea

### The storage hierarchy and why pages

| Level | Typical latency | Capacity | Persistent? |
| --- | --- | --- | --- |
| CPU cache | around 1 to 40 ns | KB to tens of MB | No |
| RAM | around 100 ns | GB to TB | No |
| NVMe SSD | around 10 to 100 microseconds | TB | Yes |
| SATA SSD | around 100 microseconds or more | TB | Yes |
| HDD | around 5 to 10 ms (seek) | TB+ | Yes |
| Network storage (cloud block) | around 0.5 to several ms | TB+ | Yes |

(Order-of-magnitude figures, not benchmarks.) Because storage is block-oriented and every I/O has a fixed cost, the DBMS moves data in **pages** (also called **blocks**): one I/O brings in many neighbouring rows. The main cost metric in classical analysis is **number of page I/Os**, not CPU.

### Layers of a storage engine

```mermaid
flowchart TD
  Q["Query executor"] --> AM["Access methods: heap scan, index scan"]
  AM --> BP["Buffer pool manager"]
  BP --> DM["Disk manager: files and pages"]
  DM --> D[("Disk or SSD")]
  BP --> WAL["WAL: log before page flush"]
```

### Pages and the slotted page layout

A page has a **header** (page ID, LSN for recovery, free space pointers, checksum) and holds **records** (tuples). Variable-length records make plain arrays impossible, so almost every engine uses a **slotted page**:

- A **slot array** (also called item pointers or line pointers) grows from the start of the page after the header. Each slot stores the offset and length of one record.
- Record bytes grow from the **end** of the page toward the front.
- **Free space** sits in the middle; the page is full when the two regions meet.
- A record is identified by a **RID** or **TID** = (page number, slot number). Records can be moved inside the page (compaction) without changing the RID because the slot stays put and only its offset changes. Indexes store RIDs.

```mermaid
flowchart LR
  H["Header"] --> S["Slot array: s0 s1 s2 ..."]
  S --> F["Free space"]
  F --> R["Records, growing backward"]
```

PostgreSQL pages are 8 KB by default (set at build time) with a 24-byte header and 4-byte line pointers; each heap tuple carries a header (about 23 bytes) with `xmin`, `xmax` for MVCC (see [[concurrency-control]]), so even narrow rows have overhead. InnoDB uses 16 KB pages (`innodb_page_size`), organizes the whole table as a clustered B+ tree, and keeps records in a singly linked list within the page.

### Record layout

- **Fixed-length** fields (int, float, char(n)) are stored at known offsets. **Variable-length** fields (varchar, text) need a length prefix or an offset array.
- A **null bitmap** stores one bit per nullable column so NULLs take almost no space.
- **Alignment**: PostgreSQL pads columns to 4 or 8 byte boundaries, so ordering columns from large to small saves space (put `bigint` and `timestamp` before `smallint` and `boolean`).
- **Large values** that do not fit a page are moved out: PostgreSQL **TOAST** compresses and slices values over about 2 KB into a side table; InnoDB stores long `TEXT/BLOB` columns on **overflow pages** keeping a 20-byte pointer (DYNAMIC row format). **Spanned records** let a record cross pages in some systems.
- **Row ID size** matters: a wide record means fewer rows per page and fewer cache hits.

### File organizations

A **file** is a collection of pages. How records are arranged in it decides which operations are fast.

| Organization | Layout | Point lookup | Range scan | Insert | Delete | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| **Heap file** | Unordered; insert anywhere with space | O(N) pages scan | O(N) | O(1), uses a free space map | Mark slot free | Default in PostgreSQL; needs indexes |
| **Sorted (sequential) file** | Ordered by key | O(log N) binary search | Sequential after seek | Costly: shift or overflow | Costly | Good for static data, merge joins |
| **Hash file** | Key hashed to a bucket page | O(1) average | Not supported | O(1) plus overflow chain | O(1) | Equality only; static or extendible hashing |
| **Clustered (index-organized)** | Rows stored in B+ tree leaf order | O(log N) | Excellent | O(log N), page splits | O(log N) | InnoDB, SQL Server clustered index, Oracle IOT |
| **Log-structured (LSM)** | Immutable sorted runs | Check several runs | Merge runs | Very fast append | Tombstone | See [[lsm-trees]] |

Heap file implementations: a **linked list** of full and free-space pages, or a **page directory** (header pages mapping each page to its free space). PostgreSQL keeps a **free space map (FSM)** and **visibility map** per table. Updates in PostgreSQL write a new tuple version and may use a **HOT update** (heap-only tuple) when no indexed column changes and space exists on the same page.

**Clustered vs heap** tradeoff: In a clustered table (InnoDB), secondary indexes store the primary key, requiring a second lookup, and random primary keys (UUID v4) cause page splits and scattered writes. In a heap table, indexes store physical TIDs and `UPDATE`s may need to touch several indexes. Details in [[indexing-structures]].

### The buffer pool

The **buffer pool** (buffer cache) is a region of RAM divided into **frames**, each able to hold one page. A **page table** (hash map from page ID to frame) tells whether a page is cached.

Operations:

1. `fetch(page_id)`: if in the page table, **pin** it (increment pin count) and return; else pick a **victim** frame (an unpinned one), write it back if **dirty**, read the requested page into it.
2. `unpin(page_id, dirty)`: decrement the pin count; mark dirty if modified.
3. A **pinned** page can never be evicted. A **dirty bit** says it must be written before reuse (WAL rule: log first, see [[recovery-and-wal]]).
4. Background writers (PostgreSQL `bgwriter`, checkpointer; InnoDB page cleaners) flush dirty pages ahead of time.

Pool sizing: PostgreSQL `shared_buffers` (often around 25 percent of RAM as a starting point, because the OS page cache also helps), InnoDB `innodb_buffer_pool_size` (commonly 50 to 75 percent of RAM on a dedicated server). Use the **buffer hit ratio** as a hint, not a goal: PostgreSQL `pg_stat_database.blks_hit / (blks_hit + blks_read)`.

### Replacement policies

| Policy | Rule | Strength | Weakness |
| --- | --- | --- | --- |
| **LRU** | Evict least recently used | Good temporal locality | **Sequential flooding**: one big scan evicts the whole hot set; needs a linked list lock |
| **MRU** | Evict most recently used | Good for looping scans larger than the pool | Bad for normal workloads |
| **FIFO** | Evict oldest loaded | Trivial | Ignores usage |
| **Clock (second chance)** | Circular hand clears a reference bit; evicts when bit is 0 | Cheap approximation of LRU | Coarse |
| **LRU-K / 2Q** | Track the K-th last access; or two queues for once-seen vs repeated | Resists scan pollution | More metadata |
| **LFU** | Evict least frequently used | Keeps popular pages | Stale popularity, needs aging |
| **ARC** | Adaptive blend of recency and frequency | Self-tuning | Patent history, more complex |
| **Midpoint insertion LRU (InnoDB)** | New pages inserted at the 3/8 point of the list ("old" sublist); promoted if touched again after `innodb_old_blocks_time` (1000 ms) | Scan resistant | Tuning needed |
| **Clock sweep with usage count (PostgreSQL)** | Each buffer has a usage count up to 5; the sweep decrements until 0 | Cheap, scan resistant | Approximation |
| **Ring buffer for scans** | Large sequential scans use a small private ring | Protects the pool | Scan data is not cached |

DBMS-specific knowledge beats the OS here: the DBMS knows the query plan (a scan, an index lookup, a nested loop), so it can **prefetch**, use **scan-sharing**, or bypass the cache. This is why many databases use direct I/O (`O_DIRECT`) to avoid **double buffering** (page cached in both the DBMS pool and the OS cache); PostgreSQL deliberately relies on the OS cache as a second tier.

### Row store vs column store

**Row store (NSM, N-ary Storage Model)**: a page holds complete rows. Reading or writing one entity touches one page. Best for **OLTP** (many small reads and writes by key).

**Column store (DSM, Decomposition Storage Model)**: each column stored contiguously in its own pages or files. A query reading 3 of 100 columns reads about 3 percent of the data; same-type values compress well with **run-length**, **dictionary** and **delta** encoding; and the CPU can process vectors with SIMD. Weakness: reconstructing one row means reading many column files, and single-row inserts or updates are costly (so they use delta stores or batched writes). Best for **OLAP**.

**PAX (Partition Attributes Across)** is a hybrid: a page holds a group of rows, but within the page values are grouped by column (minipages). It gets cache-friendly column scans with one-page row access. Parquet and ORC are **columnar file formats** with row groups, which is the same idea.

| Aspect | Row store | Column store | PAX / hybrid |
| --- | --- | --- | --- |
| Point lookup, `INSERT` | Excellent | Poor | Good |
| Scan few columns of many rows | Reads everything | Excellent | Good |
| Compression | Moderate | High | Good |
| Typical systems | PostgreSQL, MySQL, Oracle | ClickHouse, Redshift, Snowflake, DuckDB, Vertica | Parquet files, SingleStore, TiFlash-style |

More on workloads in [[oltp-olap]].

## Explained simply

Think of a library. A book is a **page**: you borrow the whole book, not a sentence. Each page of the book has a table of contents at the front (the slot array) pointing to paragraphs written from the back, so paragraphs of different lengths can be added without reshuffling the index. A **heap file** is a pile of books with no order: finding one means scanning the pile unless you have a card catalogue (an index). A **sorted file** is a shelf in alphabetical order: easy to find, annoying to insert. The **buffer pool** is your desk, which holds only ten books at a time; the **replacement policy** is how you decide which book to return to the shelf when you need a new one. A column store is a library where every shelf holds one chapter topic across all books, handy for "count every mention of X" but slow if you want one full book.

## Example

### Inspecting pages in PostgreSQL

```sql
CREATE EXTENSION IF NOT EXISTS pageinspect;
CREATE TABLE demo (id int, name text);
INSERT INTO demo SELECT g, 'user' || g FROM generate_series(1, 5) g;

SELECT ctid, id, name FROM demo;           -- ctid = (page, slot) = the TID
--  ctid  | id |  name
-- -------+----+--------
--  (0,1) |  1 | user1
--  (0,2) |  2 | user2   ... all in page 0

SELECT lp, lp_off, lp_len FROM heap_page_items(get_raw_page('demo', 0));
-- lp (slot) | lp_off (offset in page) | lp_len (record length)
--   1       | 8152                    | 34      records grow from the end of the 8192-byte page

SELECT pg_relation_size('demo') / 8192 AS pages;      -- 1
SHOW block_size;                                      -- 8192
```

Updating row 1 creates a new version: `UPDATE demo SET name='x' WHERE id=1; SELECT ctid FROM demo WHERE id=1;` returns `(0,6)`, a new slot in the same page (a HOT update).

### Buffer pool with LRU in Python

```python
from collections import OrderedDict

class BufferPool:
    def __init__(self, capacity, disk):
        self.cap, self.disk = capacity, disk
        self.frames = OrderedDict()          # page_id -> [data, dirty, pin]; order = LRU to MRU

    def fetch(self, pid):
        if pid in self.frames:
            self.frames.move_to_end(pid)     # hit: mark most recently used
        else:
            if len(self.frames) >= self.cap:
                self._evict()
            self.frames[pid] = [self.disk.read(pid), False, 0]
        self.frames[pid][2] += 1             # pin
        return self.frames[pid][0]

    def unpin(self, pid, dirty=False):
        f = self.frames[pid]; f[2] -= 1; f[1] |= dirty

    def _evict(self):
        for pid, (data, dirty, pin) in self.frames.items():   # oldest first
            if pin == 0:
                if dirty: self.disk.write(pid, data)           # write back (after WAL flush)
                del self.frames[pid]
                return
        raise RuntimeError("all pages pinned")
```

fetch and evict are O(1) average except the scan for an unpinned victim. A production pool adds a latch per frame, a free list and a clock hand.

### Worked I/O estimate

A table has 1,000,000 rows of 100 bytes each, page size 8 KB (about 80 rows per page after overhead, illustrative).

- Heap pages: 1,000,000 / 80 = 12,500 pages (about 100 MB).
- Full scan: 12,500 page reads; at 100 microseconds each on SSD about 1.25 s if every page misses the pool.
- Equality lookup via B+ tree of height 3: about 3 index pages plus 1 heap page = 4 reads.
- Column store reading one 4-byte column: 1,000,000 x 4 = 4 MB, about 500 pages before compression.

## Pitfalls

- Treating a "row read" as O(1) cost. It is at least one page I/O unless cached; wide rows reduce rows per page.
- Selecting `*` from a wide table forces large reads, defeats covering indexes and, in columnar stores, reads every column.
- Random UUID primary keys in a clustered InnoDB table cause page splits, fragmentation and cold buffer pages; prefer time-ordered IDs (UUIDv7, ULID, auto-increment) for write-heavy tables.
- Sizing the buffer pool so that it competes with the OS (swapping) or ignoring the OS page cache in PostgreSQL; both hurt.
- Believing a high cache hit ratio means a healthy system. A few giant scans can produce a good ratio while queries are still slow; look at latency and I/O per query.
- Forgetting dead tuples and bloat in PostgreSQL: updates and deletes leave old versions in pages until vacuum, enlarging scans.
- Column order and padding: a table with interleaved `boolean` and `bigint` columns wastes bytes per row in PostgreSQL, across millions of rows.

> **Note:** A page is the unit of I/O, caching, locking latches and recovery (pageLSN). Many database behaviours (torn pages, full page writes, page splits, buffer eviction) follow from that one fact.

## Revision questions

<details>
<summary>Describe the slotted page layout and why it is used.</summary>

A page header is followed by a slot array growing forward, while variable-length records grow backward from the end of the page; free space is in the middle. Slots hold record offsets, so records can be moved or compacted inside the page without changing the RID (page, slot) that indexes store.

</details>

<details>
<summary>What are the differences between heap, sorted and hashed file organizations?</summary>

Heap: unordered, cheap inserts, scans for lookups. Sorted: ordered by key, fast binary search and range scans, costly inserts. Hashed: bucket by hash, O(1) equality lookups, no ranges. Index-organized/clustered files store rows in B+ tree order and combine ordered access with logarithmic inserts.

</details>

<details>
<summary>Why does LRU perform badly for a full table scan and how do databases fix it?</summary>

A large sequential scan touches each page once and pushes the entire hot set out of the pool (sequential flooding). Fixes: a small ring buffer for scans (PostgreSQL), midpoint insertion with an "old" sublist (InnoDB), LRU-K or 2Q policies, and clock sweep with usage counts.

</details>

<details>
<summary>What does pinning a page mean in the buffer pool and what is a dirty page?</summary>

A pin count marks a page in use by a thread so it cannot be evicted. A dirty page has been modified in memory but not yet written to disk; it must be flushed (after its log records, per WAL) before its frame is reused.

</details>

<details>
<summary>Row store vs column store: when do you choose each?</summary>

Row stores suit OLTP: small point reads and writes of whole rows. Column stores suit analytics scanning a few columns over many rows, benefiting from I/O reduction, compression and vectorised execution. PAX or hybrid formats balance both.

</details>

<details>
<summary>What is TOAST (or overflow pages) and when does it kick in?</summary>

Mechanism for storing values too large for a page: PostgreSQL TOAST compresses and moves large values (beyond roughly 2 KB per tuple) into a side table; InnoDB keeps long column data on overflow pages. It keeps the main page dense so scans over small columns stay fast.

</details>

## Related

- [[recovery-and-wal]] for how page writes are ordered with the log
- [[indexing-structures]] for B+ trees stored in these pages
- [[lsm-trees]] for the alternative log-structured file organization
- [[oltp-olap]] for the workloads that drive row vs column choices
- [[query-processing]] for scan and access-method choices that use these files
- [[concurrency-control]] for page latches versus transaction locks
- [[backend/databases-relational]] for the backend overview of relational engines
