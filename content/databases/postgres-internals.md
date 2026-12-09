---
title: "PostgreSQL internals: MVCC, VACUUM and WAL"
summary: "How Postgres keeps multiple row versions (xmin/xmax), why VACUUM and autovacuum exist, how bloat and transaction ID wraparound happen, and how the write-ahead log and checkpoints give durability."
parent: postgresql
order: 10
level: advanced
tags: [postgresql, mvcc, wal, vacuum]
updated: 2026-12-08
sources:
  - https://www.postgresql.org/docs/current/mvcc-intro.html
  - https://www.postgresql.org/docs/current/routine-vacuuming.html
  - https://www.postgresql.org/docs/current/wal-intro.html
  - https://www.postgresql.org/docs/current/wal-configuration.html
  - https://www.postgresql.org/docs/current/storage-page-layout.html
  - https://www.postgresql.org/docs/current/storage-hot.html
---

## TL;DR

Postgres never overwrites a row in place: an `UPDATE` writes a new **tuple** (row version) and marks the old one dead, so readers and writers do not block each other (**MVCC**). Dead tuples are reclaimed by **VACUUM**, which also prevents **transaction ID wraparound**. Durability comes from the **write-ahead log (WAL)**: log first, data pages later, with **checkpoints** bounding recovery time.

## Core idea

### Storage layout in brief

Tables are stored as a **heap**: a file split into 8 KB **pages**. Each page holds a header, an array of **line pointers** (item ids), and **tuples**. A row's physical address is a **ctid** `(page, item)`. Large values (over about 2 KB) are moved out-of-line by **TOAST** (The Oversized-Attribute Storage Technique), which compresses and chunks them into a side table.

### MVCC: multi-version concurrency control

Every tuple header carries:

- **xmin**: the transaction ID (**xid**) that created this version.
- **xmax**: the xid that deleted or updated it (0 if still live).
- Hint bits and `ctid` pointing to the newer version after an update.

Each transaction gets a **snapshot** (the set of xids that are visible: those committed before the snapshot, excluding in-progress ones). A tuple is visible when its xmin is committed and in the snapshot, and its xmax is not (yet) committed or is outside the snapshot. The commit status itself lives in `pg_xact` (the commit log).

```mermaid
sequenceDiagram
  participant T1 as Txn 100 (reader)
  participant H as Heap page
  participant T2 as Txn 101 (writer)
  T1->>H: BEGIN, snapshot sees up to xid 99
  T2->>H: UPDATE row (tuple v1, xmin=90)
  T2->>H: set v1.xmax=101, insert v2 xmin=101
  T1->>H: SELECT, sees v1 (v2 not visible)
  T2->>H: COMMIT
  T1->>H: SELECT again at READ COMMITTED sees v2 (new snapshot per statement)
```

Consequences:

- **Readers never block writers and vice versa.** Only writers on the same row conflict.
- **`UPDATE` = insert + mark old dead.** Even changing one column copies the whole tuple.
- **Isolation levels.** `READ COMMITTED` (default) takes a new snapshot per statement; `REPEATABLE READ` uses one snapshot per transaction (it is snapshot isolation in Postgres); `SERIALIZABLE` adds SSI (serializable snapshot isolation) which can abort transactions with a serialization failure to be retried. See [[backend/transactions-isolation]].
- **HOT updates.** If an update changes no indexed column and the new version fits on the same page, Postgres makes a **heap-only tuple** that needs no new index entries. A lower `fillfactor` (for example 80-90) leaves room for HOT updates on write-heavy tables.

### Dead tuples and bloat

Old versions stay until no snapshot can see them. Those **dead tuples** occupy space, make scans slower and indexes larger. **Bloat** is that wasted space. A single long-running transaction or an idle-in-transaction session pins the oldest visible xid (the **xmin horizon**), so vacuum cannot remove anything newer. Forgotten **replication slots** and prepared transactions have the same effect.

### VACUUM

| Operation | What it does | Locks | Returns space to OS? |
| --- | --- | --- | --- |
| `VACUUM` | Marks dead tuples' space reusable inside the table, updates the **visibility map** and **free space map**, freezes old xids | Does not block reads or writes | Only trailing empty pages |
| `VACUUM (ANALYZE)` | Also refreshes planner statistics | Same | Same |
| `VACUUM FULL` | Rewrites the whole table into a new file | `ACCESS EXCLUSIVE` (blocks everything) | Yes |
| `REINDEX [CONCURRENTLY]` | Rebuilds bloated indexes | Concurrent form is light | Yes |
| `pg_repack` (extension) | Online table rewrite with brief locks | Short | Yes |

**Autovacuum** is a background launcher that runs vacuum and analyze per table when thresholds are exceeded:

```
vacuum when dead_tuples > autovacuum_vacuum_threshold (50)
                         + autovacuum_vacuum_scale_factor (0.2) * reltuples
```

Defaults mean a 100 million-row table waits for 20 million dead rows. For big, hot tables set per-table overrides, for example `ALTER TABLE events SET (autovacuum_vacuum_scale_factor = 0.01)`. Postgres 13+ also triggers vacuum on insert-only tables to set the visibility map and freeze. The **visibility map** marks pages where all tuples are visible to everyone, which enables **index-only scans** and lets vacuum skip those pages.

### Transaction ID wraparound

Transaction ids are 32-bit and compared in a circle, so only about 2 billion ids are "in the past" at any time. If a very old tuple's xmin is not renewed, after roughly 2^31 more transactions it would suddenly appear to be in the future and vanish. To prevent that, vacuum **freezes** old tuples (marks them as visible to all, forever). Controls:

- `vacuum_freeze_min_age`, `vacuum_freeze_table_age`.
- `autovacuum_freeze_max_age` (default 200 million): when a table's oldest unfrozen xid age reaches it, an anti-wraparound autovacuum is forced even if autovacuum is off.
- If age approaches about 3 million remaining, Postgres refuses new write transactions until a manual vacuum is done. This is a classic production outage.

Monitor with:

```sql
SELECT datname, age(datfrozenxid) AS xid_age FROM pg_database ORDER BY 2 DESC;
SELECT relname, age(relfrozenxid) FROM pg_class WHERE relkind = 'r' ORDER BY 2 DESC LIMIT 10;
```

Postgres 17-18 made vacuum faster (a new memory structure for dead-tuple tracking in 17, eager freezing improvements in 18), but wraparound monitoring is still your job. Multixact ids (used for row locks shared by several transactions) have an analogous wraparound limit.

### Write-ahead logging

The rule: **a data page may not be written to disk before the WAL records describing its change are flushed**. The WAL is a sequential, append-only log split into 16 MB **segments** (configurable at initdb), addressed by an **LSN** (log sequence number, a byte position).

Commit path:

1. Backend modifies the page in shared buffers (page becomes dirty).
2. It writes a WAL record to WAL buffers.
3. At `COMMIT`, WAL is `fsync`ed up to the commit record (sequential write, fast).
4. The client is told "committed". The dirty data page is written later by the background writer or checkpointer.

```mermaid
flowchart LR
  A["UPDATE in backend"] --> B["dirty page in shared buffers"]
  A --> C["WAL record in WAL buffers"]
  C --> D["COMMIT: fsync WAL"]
  D --> E["ack to client"]
  B --> F["checkpointer / bgwriter writes page later"]
  D --> G["archive / replicas read WAL"]
```

**Crash recovery** replays WAL from the last checkpoint's redo point. **Checkpoints** flush all dirty pages and record a safe starting point. Settings: `checkpoint_timeout` (default 5 min), `max_wal_size` (default 1 GB; raise it so checkpoints are timer-driven, not size-driven), `checkpoint_completion_target` (spreads I/O; default 0.9). After a checkpoint, the first modification of each page writes a **full-page image** (`full_page_writes = on`) to protect against **torn pages** (a partial 8 KB write), which is a major source of WAL volume.

WAL also powers everything else: **streaming replication** (replicas replay WAL), **PITR** (point-in-time recovery: base backup plus archived WAL replayed to a chosen time), and **logical decoding** (turning WAL into row changes; `wal_level = logical`). See [[postgres-scaling]].

`synchronous_commit` trade-offs:

| Setting | Durability | Latency |
| --- | --- | --- |
| `on` (default) | Local flush before ack | Normal |
| `off` | May lose last ~0.6 s of commits on crash, never corrupts | Lowest |
| `remote_write` / `remote_apply` | Waits for synchronous standby | Higher, safer |

## Explained simply

MVCC is like a document history in a shared editor: when someone edits a paragraph, the old text stays visible to readers who opened the doc earlier, and the new text shows for newcomers. VACUUM is the cleaner who removes old drafts nobody is still reading. If someone keeps an old draft open for days (a long transaction), the cleaner cannot throw away anything created after it.

Wraparound is a counter on a ticket machine that only goes to 4 billion and restarts. To avoid confusing old tickets with new ones, staff periodically stamp old tickets "valid forever" (freezing).

The WAL is the shop's receipt roll: write each deal on the roll immediately (cheap, sequential), arrange the shelves later. After a power cut you rebuild the shelves from the roll.

## Example

### 1. See MVCC fields

```sql
CREATE TABLE t (id int PRIMARY KEY, v text);
INSERT INTO t VALUES (1, 'a');
SELECT ctid, xmin, xmax, * FROM t;
--  ctid  | xmin | xmax | id | v
-- -------+------+------+----+---
--  (0,1) |  750 |    0 |  1 | a

UPDATE t SET v = 'b' WHERE id = 1;
SELECT ctid, xmin, xmax, * FROM t;
--  (0,2) |  751 |    0 |  1 | b      <- new version at a new ctid
```

(Txn ids are illustrative.) Install `pageinspect` to see the old tuple with `xmax = 751` still on the page until vacuum.

### 2. Measure bloat signals and run vacuum

```sql
SELECT relname, n_live_tup, n_dead_tup, last_autovacuum
FROM pg_stat_user_tables ORDER BY n_dead_tup DESC LIMIT 5;

VACUUM (VERBOSE, ANALYZE) t;
-- INFO:  table "t": found 1 removable, 1 nonremovable row versions in 1 pages
```

### 3. Find what blocks vacuum

```sql
SELECT pid, state, xact_start, now() - xact_start AS age, left(query, 60)
FROM pg_stat_activity
WHERE xact_start IS NOT NULL
ORDER BY xact_start LIMIT 5;       -- oldest transactions pin the xmin horizon

SELECT slot_name, active, restart_lsn FROM pg_replication_slots; -- stuck slots retain WAL and block cleanup
```

### 4. Tune a hot table

```sql
ALTER TABLE events SET (
  autovacuum_vacuum_scale_factor = 0.02,
  autovacuum_vacuum_cost_limit = 2000,
  fillfactor = 85
);
```

## Pitfalls

- **Idle in transaction sessions.** They pin the xmin horizon and cause bloat; set `idle_in_transaction_session_timeout`.
- **Running `VACUUM FULL` in production for routine cleanup.** It takes an exclusive lock; prefer `pg_repack` or plain vacuum tuned correctly.
- **Disabling autovacuum.** It leads to bloat and eventually forced wraparound vacuums at the worst time.
- **Ignoring replication slots.** An inactive slot keeps WAL forever and can fill the disk; use `max_slot_wal_keep_size`.
- **Huge single-statement bulk updates.** They create as many dead tuples as rows updated; batch them and let vacuum keep up.
- **Assuming `DELETE` frees disk space.** It only marks tuples dead; space returns to the OS only via rewrite or trailing truncation.
- **Counters updated on every request.** Hot rows generate heavy churn; batch, partition, or use an external counter.
- **`fsync = off` or `full_page_writes = off` for speed.** They risk unrecoverable corruption after a crash.

> **Note:** MySQL InnoDB solves the same problem differently: it updates in place and keeps old versions in an **undo log**. See [[mysql]]. Postgres's approach makes rollback instant but needs vacuum.

## Revision questions

<details>
<summary>How does MVCC work in Postgres and what do xmin and xmax mean?</summary>

Each update creates a new tuple version. `xmin` is the transaction that created the version and `xmax` the one that deleted or superseded it. A snapshot determines which versions are visible, so readers see a consistent view without locking writers.

</details>

<details>
<summary>Why is VACUUM needed and what is the difference between VACUUM and VACUUM FULL?</summary>

Dead tuples remain after updates and deletes. `VACUUM` marks their space reusable and updates the visibility and free space maps without blocking normal traffic. `VACUUM FULL` rewrites the table and returns space to the OS but holds an `ACCESS EXCLUSIVE` lock.

</details>

<details>
<summary>What is transaction ID wraparound and how do you prevent it?</summary>

Xids are 32-bit and compared modulo 2^32, so rows older than about 2 billion transactions would appear to be in the future. Vacuum freezes old tuples; keep autovacuum healthy, monitor `age(datfrozenxid)`, and remove long transactions and stuck replication slots.

</details>

<details>
<summary>Explain write-ahead logging and why commits are fast.</summary>

Changes are logged sequentially and the WAL is fsynced at commit before the client is acknowledged; dirty data pages are flushed later by checkpoints and the background writer. Sequential log writes are much cheaper than random page writes, and the log allows crash recovery by replay.

</details>

<details>
<summary>What is a HOT update?</summary>

A heap-only tuple update happens when no indexed column changes and the new version fits in the same page. Index entries need not change and the old version can be pruned cheaply, so update-heavy tables benefit from a lower fillfactor.

</details>

<details>
<summary>What do checkpoints do and which settings control them?</summary>

A checkpoint flushes dirty pages and records a redo point so recovery replays less WAL. `checkpoint_timeout`, `max_wal_size` and `checkpoint_completion_target` control frequency and I/O smoothing; too-frequent checkpoints increase full-page-image WAL volume.

</details>

## Related

- [[postgresql]] for the architecture overview
- [[postgres-indexes-and-json]] since indexes interact with HOT and bloat
- [[postgres-scaling]] for WAL-based replication
- [[mysql]] for InnoDB's undo-log approach
- [[backend/transactions-isolation]] for isolation levels
- [[dbms/recovery-and-wal]] for the general theory of WAL
- [[dbms/concurrency-control]] for MVCC versus locking
