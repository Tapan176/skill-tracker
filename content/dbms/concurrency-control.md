---
title: "Concurrency control: locking, 2PL and MVCC"
summary: "How a database lets many transactions run at once without corrupting data: shared and exclusive locks, 2PL and strict 2PL, intent locks, timestamp ordering, optimistic control and MVCC snapshots, with a comparison of every approach."
parent: acid-and-transactions
order: 10
level: advanced
tags: [dbms, concurrency, locking, mvcc]
updated: 2026-12-09
sources:
  - https://www.postgresql.org/docs/current/mvcc.html
  - https://www.postgresql.org/docs/current/explicit-locking.html
  - https://dev.mysql.com/doc/refman/8.4/en/innodb-locking.html
  - https://dl.acm.org/doi/10.1145/320473.320479
  - https://www.cs.cmu.edu/~natassa/courses/15-721/papers/bernstein-goodman-1981.pdf
---

## TL;DR

**Concurrency control** is the set of techniques a DBMS uses to run many transactions in parallel while making the result look as if they ran one after another (**serializability**) or at least free of specific anomalies. The main families are **pessimistic locking** (two-phase locking, 2PL), **timestamp ordering**, **optimistic concurrency control** (OCC) and **multiversion concurrency control** (MVCC). Most modern engines combine MVCC for reads with locks for writes.

## Explained simply

### The problem, before any jargon

A busy database serves hundreds of requests at the same moment. Running them strictly one after another would be safe but far too slow, so the database runs them side by side. The danger is that two pieces of work, each correct on its own, can damage data when their steps get mixed together.

The classic example: an account holds 100. One request deposits 50, another deposits 20. Both read the balance (100) at about the same time. The first writes 150. The second writes 120. The deposit of 50 has vanished, and nobody got an error. **Concurrency control** is the part of the database that prevents this while still letting work overlap as much as possible.

### The picture to keep in your head

Imagine a kitchen with a shared recipe book that many cooks use at once.

- A **transaction** is one cook's whole job: a group of reads and writes that must succeed or fail together (for example, "read balance, add 50, write balance").
- A **schedule** is the actual order in which all the cooks' individual steps happened, interleaved. A **serial schedule** is one cook at a time: always safe, but slow. A **serializable** schedule is interleaved but ends with the same result as some one-at-a-time order. That is the gold standard.
- Two steps **conflict** if they come from different cooks, touch the same page, and at least one of them is a write. Only conflicting steps can cause trouble.

The database has four main ways to manage the cooks. Each maps onto a kitchen habit:

- **Locking** is a sign-out sheet for each page. A **shared lock** (S) means "I am reading this page"; many cooks can hold one at once. An **exclusive lock** (X) means "I am changing this page"; only one cook can hold it, and no readers are allowed meanwhile. A cook who cannot get the lock they need waits.
- **Timestamp ordering** is a ticket machine. Each cook takes a numbered ticket on arrival, and the book remembers the highest ticket that read or wrote each page. A cook arriving with an old ticket at a page already changed by a newer one is sent back to start over instead of waiting.
- **Optimistic concurrency control** (OCC) is photocopying the page, writing on your copy, and only at the end checking whether anyone changed the original. If they did, you throw away your work and redo it.
- **MVCC** (multiversion concurrency control) is a book that keeps every edition. A cook who started reading at 10:00 keeps seeing the 10:00 edition even if someone publishes a new one at 10:05. Each transaction reads from a **snapshot**: a consistent view of the data as of one moment.

### Step by step: the lost deposit, with and without locks

T1 deposits 50 and T2 deposits 20 into an account that starts at 100. Correct final answer: 170.

**Without any control:**

| Step | T1 | T2 | Balance stored |
| --- | --- | --- | --- |
| 1 | reads 100 | | 100 |
| 2 | | reads 100 | 100 |
| 3 | writes 100 + 50 | | 150 |
| 4 | | writes 100 + 20 | 120 |

Final balance 120. T1's update was lost, because T2 computed from a value that was already stale.

**With strict two-phase locking:**

1. T1 asks for an X lock on the account (it intends to write). Nobody holds a lock, so it is granted.
2. T1 reads 100.
3. T2 asks for an X lock on the same account. T1 holds X, so T2 **waits**. It has not read anything yet.
4. T1 writes 150 and commits. Only now does it release its lock.
5. T2 gets the X lock, reads 150, writes 170, commits, releases.

Final balance 170: the same result as running T1 then T2 one at a time.

That "only release at the end" is the important part. The basic rule, **two-phase locking** (2PL), says a transaction first only acquires locks (the growing phase) and then only releases them (the shrinking phase); once it lets go of any lock it may never take another. That rule alone guarantees a serializable result. **Strict 2PL**, which almost every real system uses, goes further and holds write locks until commit. This stops another transaction from reading a value that might still be undone (a **dirty read**), and stops one abort from forcing others to abort too (a **cascading abort**).

### The same story with MVCC

Now suppose a third transaction, T3, only wants to read the balance while T1 is still running. Under plain locking, T3's shared lock clashes with T1's exclusive lock, so T3 would wait. Under MVCC, T1's write creates a new version of the row instead of overwriting the old one. T3's snapshot was taken before T1 committed, so T3 simply reads the old version (100) without waiting. This is the famous MVCC promise: **readers never block writers, and writers never block readers.**

MVCC does not remove every lock. T1 and T2 both trying to *write* the same row still collide: one waits for a row lock, or one is rejected at commit (**first-committer-wins**). And old versions take space until a background cleanup removes them (VACUUM in PostgreSQL, undo purge in MySQL's InnoDB). A transaction left open for hours keeps old versions alive and makes tables swell.

### Locks come in sizes

You can lock a single row, a page, or a whole table. Row locks let more work overlap but cost more bookkeeping. To let both sizes coexist, databases use **intent locks**: before locking a row for writing, a transaction places an "intent exclusive" (IX) marker on the table. Someone who wants to lock the whole table can then see the conflict at the table level without checking every row.

### Waiting versus retrying

The approaches differ mainly in what happens on a clash. Locking makes transactions **wait**, which can produce a **deadlock** (two transactions each waiting for a lock the other holds) that the database must break by aborting one. Timestamp ordering and OCC never wait; they **abort and retry**, which is cheap when clashes are rare and wasteful when they are common. Most modern databases mix them: MVCC for reads, locks for writes.

### How you will use this

- A plain `SELECT` that returns instantly while another session is mid-update: that is MVCC serving an older version.
- An `UPDATE` that hangs until another session commits: a row lock held under strict 2PL.
- Read-then-write code ("read stock, subtract one, write stock"): use an atomic `UPDATE stock = stock - 1`, `SELECT ... FOR UPDATE`, or a version column with retry, or you will lose updates.
- An error like `could not serialize access due to concurrent update` in PostgreSQL: first-committer-wins rejected your write. Retry the whole transaction.
- Growing table size or slow queries traced to an `idle in transaction` session: a long-open transaction pinning old MVCC versions.

## Core idea

### The problem

Two transactions that are each correct alone can corrupt data when interleaved. The classic case is a **lost update**: T1 and T2 both read balance 100, T1 writes 150, T2 writes 120, and T1's deposit vanishes. A **schedule** (see [[acid-and-transactions]]) is a particular interleaving of operations. A **serial schedule** runs transactions one at a time and is always correct but slow. A **serializable schedule** is an interleaving whose effect equals some serial schedule. The **scheduler** (the concurrency control component) decides which operation may proceed, which must wait and which transaction must abort.

Two operations **conflict** if they belong to different transactions, touch the same item, and at least one is a write (read-write, write-read, write-write). Conflicting operations must keep a consistent order across transactions, or the schedule is not conflict serializable.

### Lock modes

A **lock** is a permission a transaction must hold before accessing an item. The lock manager keeps a table of who holds what and a queue of waiters.

- **Shared lock (S, read lock)**: many transactions may hold S on the same item. Needed to read.
- **Exclusive lock (X, write lock)**: only one holder, and no S locks can coexist. Needed to write.

Compatibility matrix:

| Held \ Requested | S | X |
| --- | --- | --- |
| none | grant | grant |
| S | grant | wait |
| X | wait | wait |

A **lock upgrade** turns S into X (common in read-then-update code and a classic source of deadlocks, see [[deadlocks-in-databases]]). A **downgrade** turns X into S.

### Two-phase locking (2PL)

Locking alone does not guarantee serializability. If T1 releases a lock early and re-acquires later, other transactions can slip in between. **Two-phase locking** adds one rule: a transaction has a **growing phase** (acquire locks only) followed by a **shrinking phase** (release locks only). Once it releases any lock it may never acquire another. The moment of the last acquisition is the **lock point**.

**Theorem:** every schedule produced by 2PL is conflict serializable. Equivalent serial order equals lock-point order.

```mermaid
flowchart LR
  A["Begin"] --> B["Growing phase: acquire S/X locks"]
  B --> C["Lock point"]
  C --> D["Shrinking phase: release locks"]
  D --> E["End"]
```

Variants:

| Variant | Rule | Guarantees | Cost |
| --- | --- | --- | --- |
| Basic 2PL | No acquire after first release | Conflict serializable | Allows cascading aborts, deadlocks |
| Conservative (static) 2PL | Acquire all locks before starting | Serializable and deadlock free | Must know the lock set in advance; low concurrency |
| Strict 2PL | Hold all X locks until commit/abort | Serializable plus **strict** schedules (no dirty reads or writes, no cascading aborts) | Longer lock hold times |
| Rigorous (strong strict) 2PL | Hold all locks (S and X) until commit/abort | Serializable in commit order | Even less concurrency; simplest to implement |

**Cascading abort**: T2 reads a value written by uncommitted T1, T1 aborts, so T2 must abort too. Strict 2PL prevents this because T1's X lock blocks T2's read until T1 ends. Real systems nearly always implement strict or rigorous 2PL.

### Lock granularity and intent locks

**Granularity** is the size of the locked unit: database, table, page, row, or even a single column value. Fine granularity (row) gives high concurrency but a large lock table; coarse granularity (table) is cheap but blocks more.

To let table-level and row-level locks coexist safely, systems use a **lock hierarchy** with **intent locks**. Before locking a row in X mode, a transaction places an **IX** (intent exclusive) lock on the table and page, announcing "I hold or will hold X on something below." Another transaction wanting a whole-table lock can then detect the conflict at the top without scanning all rows.

| Mode | Meaning |
| --- | --- |
| IS | Intent to take S locks lower down |
| IX | Intent to take X locks lower down |
| S | Read the whole subtree |
| SIX | S on the whole subtree plus IX (read everything, update some rows) |
| X | Write the whole subtree |

Compatibility (Y = compatible):

| | IS | IX | S | SIX | X |
| --- | --- | --- | --- | --- | --- |
| IS | Y | Y | Y | Y | N |
| IX | Y | Y | N | N | N |
| S | Y | N | Y | N | N |
| SIX | Y | N | N | N | N |
| X | N | N | N | N | N |

The protocol: locks are taken **top-down** (root to leaf) and released **bottom-up**. To get S or IS on a node you need IS or IX on its parent; to get X, IX or SIX you need IX or SIX on its parent. PostgreSQL has analogous table-level modes (`ACCESS SHARE`, `ROW SHARE`, `ROW EXCLUSIVE`, `SHARE`, `ACCESS EXCLUSIVE`, and others), and InnoDB (MySQL 8.4) uses explicit `IS`/`IX` table locks.

**Lock escalation**: when a transaction holds too many row locks, some engines (SQL Server, Db2) convert them to one table lock to save memory. This reduces overhead but can suddenly block everyone else. PostgreSQL and InnoDB do not escalate.

### Phantoms and predicate locks

Row locks protect existing rows, not rows that do not exist yet. If T1 runs `SELECT ... WHERE age > 30` twice and T2 inserts a matching row in between, T1 sees a **phantom**. Fixes: **predicate locks** (lock the condition itself; correct but expensive), **index-range locks** (lock the range scanned in an index), or **next-key locking** in InnoDB (a record lock plus a **gap lock** on the interval before it, active under REPEATABLE READ). PostgreSQL's SERIALIZABLE level uses **SIREAD predicate locks** that never block, only track dependencies (see [[isolation-anomalies]]).

### Timestamp ordering (TO)

Instead of making transactions wait, **timestamp ordering** gives each transaction a unique timestamp TS(T) at start and forces the execution to be equivalent to the serial order of timestamps. Each item X stores `R-ts(X)` (largest timestamp of any reader) and `W-ts(X)` (largest timestamp of any writer).

- **Read(X) by T**: if TS(T) < W-ts(X), T is trying to read something written "in its future", so abort and restart T with a new timestamp. Otherwise read and set R-ts(X) = max(R-ts, TS(T)).
- **Write(X) by T**: if TS(T) < R-ts(X) or TS(T) < W-ts(X), abort T. Otherwise write and set W-ts(X) = TS(T).
- **Thomas write rule**: if TS(T) < W-ts(X) but TS(T) >= R-ts(X), the write is obsolete; skip it instead of aborting. This allows some schedules that are view but not conflict serializable.

TO is deadlock free (nobody waits for anybody) but can starve long transactions and does not by itself give recoverable schedules unless writes are buffered until commit.

### Optimistic concurrency control (OCC)

**OCC** assumes conflicts are rare. Transactions run without locks in three phases:

1. **Read phase**: read items, write only to a private workspace.
2. **Validation phase**: at commit, check whether any concurrent committed transaction wrote something this one read (backward validation) or whether it conflicts with active transactions (forward validation).
3. **Write phase**: if validation passes, install the writes; otherwise abort and retry.

OCC wins when the workload is read-heavy and contention is low (no lock overhead, no waiting). It loses under high contention, where many transactions do work and then get aborted at validation. The application-level version is a **version column** or ETag: `UPDATE ... WHERE id = ? AND version = ?` and retry if zero rows changed.

### Multiversion concurrency control (MVCC)

**MVCC** keeps several **versions** of each row, so readers and writers do not block each other: "readers never block writers, writers never block readers." Each transaction (or statement) reads from a **snapshot**, a consistent view of the database as of one moment.

Mechanics differ per engine:

- **PostgreSQL**: every row version (tuple) has hidden `xmin` (transaction ID that created it) and `xmax` (transaction that deleted or superseded it). An `UPDATE` writes a new tuple and sets `xmax` on the old one. A snapshot records the oldest still-running transaction ID, the next ID, and the list of in-progress IDs; a tuple is visible if `xmin` committed before the snapshot and `xmax` is not (yet) committed. Dead tuples are reclaimed by **VACUUM**. Old versions live in the table itself.
- **MySQL InnoDB**: the clustered index holds the newest version; older versions are rebuilt from **undo logs** through a roll pointer. A **read view** decides visibility using transaction IDs. A **purge** thread removes undo no longer needed.
- **Oracle**: undo segments plus the **SCN** (system change number) as snapshot marker.
- **SQL Server**: optional row versioning in `tempdb` (`READ_COMMITTED_SNAPSHOT`, `SNAPSHOT` isolation).

Snapshot timing is what separates isolation levels in MVCC engines: **READ COMMITTED** takes a new snapshot per statement; **REPEATABLE READ** / **snapshot isolation** takes one snapshot per transaction.

**Snapshot isolation (SI)** has a key rule: **first-committer-wins** (or first-updater-wins). If two concurrent transactions write the same row, the second fails (PostgreSQL: `could not serialize access due to concurrent update`). SI prevents dirty reads, non-repeatable reads and lost updates, but not **write skew** (see [[isolation-anomalies]]).

MVCC costs: extra storage for versions, **bloat** (PostgreSQL) or long undo chains (InnoDB) when a transaction stays open for hours, and background cleanup. Writers still lock each other: MVCC does not remove write-write locks.

```mermaid
sequenceDiagram
  participant T1 as T1 reader
  participant DB as Row versions
  participant T2 as T2 writer
  T1->>DB: BEGIN, snapshot at xid 100
  T2->>DB: UPDATE x, creates v2 at xid 101
  T2->>DB: COMMIT
  T1->>DB: SELECT x
  DB-->>T1: v1 (v2 invisible to snapshot 100)
```

## Example

### Seeing locks block in PostgreSQL

Run in two `psql` sessions against a table `accounts(id int primary key, balance int)`.

```sql
-- Session A
BEGIN;
UPDATE accounts SET balance = balance - 50 WHERE id = 1;  -- takes a row X lock
-- (do not commit yet)

-- Session B
BEGIN;
SELECT balance FROM accounts WHERE id = 1;   -- returns immediately: MVCC read of old version
UPDATE accounts SET balance = balance + 10 WHERE id = 1;  -- blocks: needs the same row lock

-- Session C: inspect who waits for whom
SELECT pid, wait_event_type, wait_event, state, left(query, 40) AS q
FROM pg_stat_activity WHERE datname = current_database();
-- Session B shows wait_event_type = Lock, wait_event = transactionid

-- Session A
COMMIT;   -- B's UPDATE now proceeds
```

The plain `SELECT` did not block because of MVCC, while the second write did block because writers still serialize per row.

### Strict 2PL schedule, worked

```
T1: lock-X(A) read(A) A=A-50 write(A) lock-X(B) read(B) B=B+50 write(B) commit, unlock all
T2:                     lock-S(A) .......... waits ........................ read(A) ...
```

T2 cannot read A until T1 commits (T1 holds X until the end), so T2 sees either both changes or none. Serial order equals commit order: T1 then T2.

### Python: a tiny lock table with compatibility check

```python
from collections import defaultdict

class LockManager:
    def __init__(self):
        self.holders = defaultdict(dict)  # item -> {txn: "S" | "X"}

    def can_grant(self, txn, item, mode):
        others = {t: m for t, m in self.holders[item].items() if t != txn}
        if mode == "S":
            return all(m == "S" for m in others.values())
        return not others  # X requires nobody else

    def acquire(self, txn, item, mode):
        if not self.can_grant(txn, item, mode):
            return False  # caller must wait (or detect deadlock)
        cur = self.holders[item].get(txn)
        if cur != "X":  # keep X if already held; upgrade S -> X otherwise
            self.holders[item][txn] = mode
        return True

    def release_all(self, txn):  # strict 2PL: called only at commit/abort
        for item in list(self.holders):
            self.holders[item].pop(txn, None)

lm = LockManager()
print(lm.acquire("T1", "A", "S"), lm.acquire("T2", "A", "S"))  # True True
print(lm.acquire("T2", "A", "X"))  # False: T1 still holds S
```

### Optimistic update with a version column

```sql
SELECT id, stock, version FROM products WHERE id = 7;   -- returns stock=5, version=12
UPDATE products SET stock = 4, version = version + 1
WHERE id = 7 AND version = 12;
-- "UPDATE 1" means success; "UPDATE 0" means someone else won, so re-read and retry
```

## Comparison of approaches

| Approach | Blocks? | Deadlocks? | Aborts | Best for | Weakness |
| --- | --- | --- | --- | --- | --- |
| 2PL (strict) | Yes, readers and writers | Yes | On deadlock | Write-heavy, high contention | Reader/writer blocking, deadlocks |
| Conservative 2PL | Yes, up front | No | None for deadlock | Known access sets | Needs lock set in advance |
| Timestamp ordering | No | No | Often (late operations) | Short transactions | Starvation, restart cost |
| OCC | No until validation | No | At commit | Read-heavy, low conflict | Wasted work under contention |
| MVCC (snapshot) | Only write-write | Yes (write locks) | First-updater-wins | Mixed read/write OLTP | Version storage, write skew |
| MVCC plus SSI | Only write-write | Yes | Dangerous structures | Serializable with high read concurrency | Some false-positive aborts |
| Application-level OCC | No | No | Retry in app | Web apps, stateless services | Must code retries |

## Pitfalls

- Assuming MVCC means no locks. Writers still take row locks and can deadlock; DDL takes table locks that block even readers (PostgreSQL `ACCESS EXCLUSIVE`).
- Long-running transactions in MVCC engines pin old versions: table bloat in PostgreSQL, huge undo and slow purge in InnoDB. Keep transactions short and watch `idle in transaction`.
- Treating snapshot isolation as serializable. It still permits write skew; use SERIALIZABLE, explicit locks, or constraints.
- Holding locks across user think time or network calls (for example, an HTTP request while a transaction is open). Contention grows with lock duration.
- Reading then writing (`SELECT` then `UPDATE`) in a loop under READ COMMITTED: a lost update unless you use `SELECT ... FOR UPDATE`, an atomic `UPDATE x = x + 1`, or a version check.
- Relying on lock escalation behaviour: SQL Server may turn thousands of row locks into a table lock, blocking unrelated work; PostgreSQL never does.
- Forgetting retries. OCC, timestamp ordering and PostgreSQL SERIALIZABLE all abort transactions by design; the application must catch the error and retry the whole transaction.

> **Note:** Interviewers often ask "does MVCC replace locking?" The right answer: MVCC removes read-write blocking, but write-write conflicts still need locks or first-committer-wins validation.

## Revision questions

<details>
<summary>What is two-phase locking and why does it guarantee serializability?</summary>

A transaction has a growing phase (only acquires locks) and a shrinking phase (only releases). Because no lock is acquired after a release, conflicting transactions are ordered consistently by their lock points, so the precedence graph has no cycle and the schedule is conflict serializable.

</details>

<details>
<summary>How do strict 2PL and rigorous 2PL differ, and why do databases prefer them to basic 2PL?</summary>

Strict 2PL holds exclusive locks until commit or abort; rigorous holds all locks (shared too) until then. Both prevent dirty reads and cascading aborts and make commit order equal serial order. Basic 2PL releases locks early and can expose uncommitted data.

</details>

<details>
<summary>What are intent locks and what problem do they solve?</summary>

IS, IX and SIX locks placed on coarser granules (table, page) to announce that finer locks (rows) are held below. They let the lock manager check a table-level request against row-level activity by looking at only the table node instead of every row.

</details>

<details>
<summary>Explain how MVCC lets readers avoid blocking writers. What does it cost?</summary>

Each write creates a new row version; readers use a snapshot and see the version that was current when it started. Costs: extra storage, cleanup (VACUUM in PostgreSQL, undo purge in InnoDB), bloat from long transactions, and write-write conflicts still require locks. Plain snapshot isolation also allows write skew.

</details>

<details>
<summary>When would you choose optimistic over pessimistic concurrency control?</summary>

When transactions rarely touch the same data (read-heavy, wide key spread) and aborting plus retrying is cheap. Under high contention optimistic control wastes work on transactions that fail validation, so pessimistic locking (for example `SELECT ... FOR UPDATE`) is better.

</details>

<details>
<summary>What is the Thomas write rule?</summary>

In timestamp ordering, if a transaction's write has a timestamp older than the item's write timestamp but not older than its read timestamp, the write is already overwritten logically, so it is ignored instead of aborting the transaction.

</details>

## Related

- [[acid-and-transactions]] for schedules, serializability and the isolation property
- [[isolation-anomalies]] for the anomalies each isolation level allows and how SSI works
- [[deadlocks-in-databases]] for what happens when lock waits form a cycle
- [[recovery-and-wal]] for how undo and redo interact with strict schedules
- [[indexing-structures]] for index-range and next-key locking context
- [[backend/transactions-isolation]] for the backend-engineering view of isolation levels
- [[backend/sql-indexes-queries]] for how index choices change which rows get locked
