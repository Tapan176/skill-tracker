---
title: "Recovery: logging, WAL and checkpoints"
summary: "How a database survives crashes without losing committed data: write-ahead logging, undo and redo, steal and no-force buffer policies, ARIES, checkpoints, shadow paging, fsync and durability, plus PostgreSQL and InnoDB specifics."
parent: null
order: 70
level: advanced
tags: [dbms, recovery, wal, durability]
updated: 2026-12-08
sources:
  - https://www.postgresql.org/docs/current/wal-intro.html
  - https://www.postgresql.org/docs/current/wal-reliability.html
  - https://dev.mysql.com/doc/refman/8.4/en/innodb-redo-log.html
  - https://dl.acm.org/doi/10.1145/128765.128770
  - https://www.sqlite.org/wal.html
---

## TL;DR

A DBMS must keep **atomicity** (all or nothing) and **durability** (committed data survives crashes) even though memory is lost on a crash and disk writes are slow. The standard answer is **write-ahead logging (WAL)**: record every change in a sequential **log** and force that log to disk before the change (or the commit) is considered done. After a crash, **recovery** replays the log: **redo** what committed but never reached the data files and **undo** what did not commit. **Checkpoints** bound how much log must be replayed. The canonical algorithm is **ARIES**.

## Core idea

### The failure model

Three failure classes need different tools:

| Failure | Example | What survives | Recovery tool |
| --- | --- | --- | --- |
| **Transaction failure** | Constraint violation, deadlock victim, `ROLLBACK` | Everything else | Undo using the log |
| **System crash** | Power loss, kernel panic, process kill | Disk contents; memory lost | Redo and undo from the log |
| **Media failure** | Disk dies | Backups, replicas, archived log | Restore backup plus replay archived WAL (see [[backend/database-scaling]]) |

The hard part of crash recovery: the **buffer pool** (page cache in memory, see [[storage-and-pages]]) holds modified (**dirty**) pages that may or may not have been written to disk.

### Buffer management policies: steal and force

Two decisions define how much recovery work is needed:

- **STEAL**: the buffer manager may write a dirty page containing **uncommitted** changes to disk (to free memory). Then the data file may contain changes that must be **undone** after a crash.
- **NO-STEAL**: uncommitted pages stay in memory. No undo needed, but big transactions cannot exceed memory.
- **FORCE**: all pages a transaction modified are written to disk at commit. No redo needed, but commits are slow (random I/O).
- **NO-FORCE**: commit does not flush data pages; committed data may exist only in memory. Redo is needed.

| Policy | Undo needed? | Redo needed? | Performance |
| --- | --- | --- | --- |
| NO-STEAL + FORCE | No | No | Poor: random writes at every commit, memory limit |
| NO-STEAL + NO-FORCE | No | Yes | Memory-bound |
| STEAL + FORCE | Yes | No | Slow commits |
| **STEAL + NO-FORCE** | Yes | Yes | Best; used by almost every serious engine |

STEAL + NO-FORCE needs both undo and redo, and that is exactly what the log provides.

### Write-ahead logging

The **WAL rule** has two parts:

1. **Undo rule (WAL proper)**: before a dirty page is written to disk, all log records describing changes to that page must already be on disk. (Allows safe STEAL.)
2. **Redo rule (force log at commit)**: a transaction is committed only after its commit record and all earlier log records are on stable storage. (Allows NO-FORCE.)

Why the log is cheap: appends are **sequential** writes (one fsync per group of commits) while data pages are scattered random writes that can be deferred and batched.

Each log record has a **LSN** (log sequence number, monotonically increasing, usually the byte offset). Each data page stores a **pageLSN**: the LSN of the last log record applied to it. This is how recovery knows whether a page already contains a change.

Log record kinds (ARIES style):

- **Update**: `<LSN, txnID, prevLSN, pageID, undo info, redo info>`. Physical (before/after bytes), logical (operation like "insert key"), or **physiological** (physical to a page, logical within it: the common compromise).
- **Commit / Abort / End** records.
- **Compensation log record (CLR)**: written while undoing; describes the undo action so it is itself redo-only and never undone twice. Has an `undoNextLSN` pointer.
- **Checkpoint** records: `begin_checkpoint` and `end_checkpoint` with the dirty page table and active transaction table.

```mermaid
sequenceDiagram
  participant App
  participant BP as Buffer pool
  participant WAL as WAL on disk
  participant DF as Data file
  App->>BP: UPDATE row, page becomes dirty
  BP->>WAL: append update record
  App->>WAL: COMMIT, append commit record
  WAL-->>App: fsync then ack
  Note over BP,DF: Dirty page written later (background or checkpoint)
  BP->>DF: write page after its log is durable
```

### Simple logging variants

| Scheme | How it works | Recovery | Drawback |
| --- | --- | --- | --- |
| **Deferred update** (no-undo/redo) | Changes buffered until commit, then logged and applied | Redo committed only | Large transactions need memory |
| **Immediate update** (undo/redo) | Changes may reach disk before commit, log has old and new values | Undo uncommitted, redo committed | More work; most flexible |
| **Undo-only** (force) | Flush data before commit | Undo only | Slow commit |
| **Redo-only** (no-steal) | Flush log only | Redo only | Memory bound |

### Checkpoints

Without checkpoints, recovery would replay the log from the beginning of time. A **checkpoint** records a point such that recovery needs only log after (roughly) that point.

- **Sharp checkpoint**: stop transactions, flush all dirty pages, write a record. Simple, but causes a pause.
- **Fuzzy checkpoint** (ARIES, PostgreSQL, InnoDB): do not stop work; write a begin record, snapshot the dirty page table and active transaction table into an end record, and flush dirty pages gradually in the background. Recovery starts from the earliest `recLSN` in the dirty page table.

PostgreSQL triggers checkpoints by `checkpoint_timeout` (default 5 min) or when WAL reaches `max_wal_size` (default 1 GB), spreading writes with `checkpoint_completion_target` (default 0.9). InnoDB uses a circular redo log capacity (`innodb_redo_log_capacity`, MySQL 8.0.30 and later) with continuous fuzzy flushing. Longer checkpoint intervals mean fewer writes but longer crash recovery and more WAL on disk.

### ARIES: three-pass recovery

**ARIES** (Algorithms for Recovery and Isolation Exploiting Semantics, Mohan et al., 1992) uses STEAL + NO-FORCE with three principles: write-ahead logging, **repeating history during redo** (replay everything, even loser transactions' changes), and **logging changes during undo** (CLRs).

After a crash, recovery runs:

1. **Analysis**: scan from the last checkpoint to the end of the log. Rebuild the **dirty page table (DPT)** (pages possibly dirty, each with `recLSN`, the first LSN that dirtied it) and the **transaction table** (transactions active at crash, their `lastLSN`). Transactions with a commit record are winners; those without are **losers**.
2. **Redo**: start at the smallest `recLSN` in the DPT and replay every update and CLR forward. Skip a record if the page is not in the DPT, the page's `recLSN` is greater than the record LSN, or the on-disk `pageLSN >= LSN` (already applied). This **repeats history**, restoring the exact state at crash time.
3. **Undo**: roll back all loser transactions by walking their `prevLSN` chains backward, writing a CLR for each undone update. If the system crashes again during undo, the CLRs stop work from being repeated.

```mermaid
flowchart LR
  A["Crash"] --> B["Analysis: find DPT and losers"]
  B --> C["Redo: repeat history from min recLSN"]
  C --> D["Undo: roll back losers, write CLRs"]
  D --> E["Database consistent"]
```

### Shadow paging

An alternative with no log: keep a **page table** mapping logical pages to disk pages. A transaction writes modified pages to **new** locations (copy-on-write) while a **current** page table is built; the **shadow** (old) table stays untouched. Commit atomically switches a root pointer from the shadow table to the current table. Abort discards the current table. Pros: no undo or redo, instant recovery. Cons: fragmentation, page-table copying, hard to support concurrent transactions and group commit. Systems using the idea: LMDB and BoltDB (copy-on-write B-trees), and SQLite's rollback journal is a related older approach. Most OLTP engines prefer WAL.

### Durability and fsync

Writing to a file does not make it durable: data sits in the OS page cache until flushed. `fsync()` (or `fdatasync`, `O_DSYNC`) asks the OS to push to the device, and the device may still hold it in a volatile write cache unless it has power-loss protection or honors flush commands.

- PostgreSQL `fsync=on` and `synchronous_commit=on` (defaults) flush WAL at commit. `synchronous_commit=off` returns before flush: a crash can lose the last few hundred milliseconds of commits (up to about 3 times `wal_writer_delay`) but never corrupts the database. `fsync=off` can corrupt data; use only for throwaway loads.
- InnoDB `innodb_flush_log_at_trx_commit`: 1 (default, flush every commit, fully durable), 2 (write to OS cache each commit, flush each second: survives a mysqld crash but not an OS crash), 0 (flush each second).
- **Group commit**: many transactions share one fsync, raising throughput.
- **Torn pages**: an 8 KB page write may be only partly persisted. PostgreSQL logs the **full page image** after each checkpoint on first modification (`full_page_writes=on`); InnoDB uses a **doublewrite buffer**.
- **Replication** extends durability: synchronous replicas acknowledge WAL before commit returns. WAL is also the basis for **point-in-time recovery (PITR)** and logical decoding.

## Explained simply

Imagine editing a long document on a flaky computer. Saving the full file every few keystrokes is slow (force). Instead you keep a **diary** beside you: before touching the document you write "changed paragraph 3 from X to Y" and make sure that line is truly written down. If the computer dies, you read the diary: finished edits that never reached the file get replayed (redo); half-done edits that did reach it get reversed (undo). A **checkpoint** is a bookmark in the diary saying "everything before here is already safely in the document," so you do not reread old pages. Shadow paging is the opposite habit: write the new version of the page on a fresh sheet and swap the cover page when done.

## Example

### Worked recovery scenario

```
LSN 10: T1 update P1 (A: 5 -> 6)
LSN 20: T2 update P2 (B: 7 -> 8)
LSN 30: T1 commit
LSN 40: checkpoint (DPT = {P1:10, P2:20}, ATT = {T2})
LSN 50: T2 update P1 (C: 1 -> 2)
        --- CRASH ---   (T2 never committed; P2 was flushed earlier; P1 was not)
```

- Analysis: from LSN 40, ATT = {T2}; T1 already committed (winner), T2 is a loser. DPT: P1 (recLSN 10), P2 (recLSN 20), min recLSN = 10.
- Redo from LSN 10: re-apply LSN 10 to P1 if pageLSN < 10; LSN 20 to P2 only if pageLSN < 20 (it was flushed, so skip); LSN 50 to P1.
- Undo T2: undo LSN 50 (C back to 1), write CLR; undo LSN 20 (B back to 7), write CLR; write an end record. T1's change A = 6 survives; T2's changes are gone.

### Observing WAL in PostgreSQL

```sql
SELECT pg_current_wal_lsn();                       -- e.g. 0/1A3F2B8
INSERT INTO t VALUES (1);
SELECT pg_current_wal_lsn();                       -- advanced: the insert and commit were logged
SELECT pg_walfile_name(pg_current_wal_lsn());      -- file name, e.g. 000000010000000000000001
CHECKPOINT;                                        -- force a checkpoint
SHOW synchronous_commit;                           -- on
SHOW checkpoint_timeout;                           -- 5min
```

```bash
# Inspect records (needs access to the data directory; path from an env var)
pg_waldump -p "$PGDATA/pg_wal" -s 0/1A3F000 -n 5
# rmgr: Heap  len: ... desc: INSERT off 1 flags 0x00 ...
# rmgr: Transaction ... desc: COMMIT ...
```

### Python: toy write-ahead log with redo/undo

```python
import json, os

class TinyDB:
    def __init__(self, path):
        self.path, self.data, self.log = path, {}, open(path + ".wal", "a+")
        self.recover()

    def _append(self, rec, sync=False):
        self.log.write(json.dumps(rec) + "\n"); self.log.flush()
        if sync: os.fsync(self.log.fileno())         # force log at commit (redo rule)

    def update(self, txn, key, new):
        old = self.data.get(key)
        self._append({"t": txn, "op": "upd", "k": key, "old": old, "new": new})  # log BEFORE change
        self.data[key] = new

    def commit(self, txn):
        self._append({"t": txn, "op": "commit"}, sync=True)

    def recover(self):
        self.log.seek(0)
        recs = [json.loads(l) for l in self.log if l.strip()]
        winners = {r["t"] for r in recs if r["op"] == "commit"}
        for r in recs:                                # redo pass: repeat history
            if r["op"] == "upd": self.data[r["k"]] = r["new"]
        for r in reversed(recs):                      # undo pass: roll back losers
            if r["op"] == "upd" and r["t"] not in winners:
                if r["old"] is None: self.data.pop(r["k"], None)
                else: self.data[r["k"]] = r["old"]
```

Complexity: recovery is O(log length since the last checkpoint). A real engine adds LSNs, pageLSN checks, CLRs and checkpoints.

## Comparison of recovery approaches

| Approach | Needs log? | Undo | Redo | Commit cost | Where used |
| --- | --- | --- | --- | --- | --- |
| WAL, STEAL/NO-FORCE (ARIES) | Yes | Yes | Yes | One sequential fsync | PostgreSQL, InnoDB, SQL Server, Oracle (undo segments plus redo logs), Db2 |
| Deferred update | Yes | No | Yes | Log fsync | Memory-bound systems |
| Shadow paging | No | No | No | Write new pages plus root pointer flip | LMDB, BoltDB, some filesystems |
| Rollback journal | Yes (old pages) | Yes | No | Flush data before commit | SQLite default journal mode |
| Command logging | Yes (operations) | No | Replay commands | Cheap | VoltDB-style in-memory systems |
| Replication-based | Replica log | Failover | Replay | Network round trip | Raft-based stores, Aurora-style |

## Pitfalls

- Believing that commit writes data pages to disk. With NO-FORCE only the log is flushed at commit; pages are written later.
- Turning off `fsync` or using `innodb_flush_log_at_trx_commit=0/2` for speed without understanding the loss window. PostgreSQL `synchronous_commit=off` loses recent commits but stays consistent; `fsync=off` can corrupt.
- Disks or virtual volumes with volatile write caches that ignore flushes make fsync a lie; use power-loss protected storage or verify with `pg_test_fsync`.
- Letting WAL pile up: an idle replication slot or failing `archive_command` prevents PostgreSQL from recycling WAL and can fill the disk.
- Very large checkpoint intervals give faster steady-state writes but slow crash recovery and big WAL volume; tune `max_wal_size` so checkpoints are time-driven, not size-driven.
- Confusing the WAL (physical recovery log) with an audit log or the binary log (MySQL binlog, used for replication and PITR at the server layer, separate from InnoDB's redo log).
- Forgetting that undo must also be logged (CLRs). A crash during rollback must not undo an update twice.

> **Note:** In interviews, state the three ARIES ideas explicitly: write-ahead logging, repeating history during redo, and logging changes during undo. Also name the buffer policy: STEAL + NO-FORCE.

## Revision questions

<details>
<summary>What is write-ahead logging and why is it required?</summary>

Log records describing a change must reach stable storage before the changed data page does, and the commit record must be durable before commit is acknowledged. This gives atomicity (undo from the log if a stolen page holds uncommitted data) and durability (redo committed changes whose pages never reached disk), while keeping commit cost to a sequential log write.

</details>

<details>
<summary>Explain STEAL/NO-STEAL and FORCE/NO-FORCE. Which combination do databases use?</summary>

STEAL allows uncommitted pages to be flushed (needs undo); FORCE requires pages be flushed at commit (avoids redo). Practical engines use STEAL + NO-FORCE for performance, so they need both undo and redo, supplied by the WAL.

</details>

<details>
<summary>Walk me through the three phases of ARIES recovery.</summary>

Analysis rebuilds the dirty page table and active transaction table from the last checkpoint and finds losers. Redo replays all logged changes from the smallest recLSN, skipping those already on the page by pageLSN, repeating history. Undo rolls back loser transactions backward via prevLSN, writing compensation log records so that undo is not repeated after another crash.

</details>

<details>
<summary>What is a fuzzy checkpoint and what does it buy you?</summary>

A checkpoint taken without halting transactions: it records the dirty page table and active transactions while dirty pages are flushed gradually. It bounds recovery time (start redo at the minimum recLSN) without stalling the system.

</details>

<details>
<summary>What does fsync guarantee and how can durability still fail?</summary>

fsync forces file data from OS cache to the storage device. Durability can still fail if the device acknowledges flushes while holding data in a volatile cache, if applications disable fsync or use relaxed commit settings, or if a torn page write is not covered by full-page images or a doublewrite buffer.

</details>

<details>
<summary>How is shadow paging different from WAL?</summary>

Shadow paging writes modified pages to new locations and atomically swaps a root pointer from the old page table to the new one, so there is nothing to undo or redo. It suffers from fragmentation and poor support for concurrent writers, so most OLTP engines use WAL instead.

</details>

## Related

- [[acid-and-transactions]] for atomicity and durability as properties and transaction states
- [[storage-and-pages]] for the buffer pool and page layout that recovery protects
- [[concurrency-control]] for how strict schedules simplify undo
- [[lsm-trees]] for how an LSM tree uses a WAL for its memtable
- [[distributed-databases]] for replicated logs and consensus
- [[backend/database-scaling]] for replication and point-in-time recovery in practice
- [[backend/databases-relational]] for the backend overview of relational engines
