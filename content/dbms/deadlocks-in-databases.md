---
title: "Deadlocks in databases"
summary: "Why transactions end up waiting on each other forever and how engines cope: wait-for graphs, detection and victim selection, prevention schemes (wait-die, wound-wait), timeouts, lock ordering and how to read PostgreSQL, MySQL and SQL Server deadlock logs."
parent: acid-and-transactions
order: 30
level: intermediate
tags: [dbms, deadlock, locking, transactions]
updated: 2026-12-09
sources:
  - https://www.postgresql.org/docs/current/explicit-locking.html#LOCKING-DEADLOCKS
  - https://dev.mysql.com/doc/refman/8.4/en/innodb-deadlocks.html
  - https://dev.mysql.com/doc/refman/8.4/en/innodb-deadlock-detection.html
  - https://learn.microsoft.com/en-us/sql/relational-databases/sql-server-transaction-locking-and-row-versioning-guide
  - https://www.postgresql.org/docs/current/runtime-config-locks.html
---

## TL;DR

A **deadlock** happens when two or more transactions each hold a lock the other needs, so none can proceed. A database cannot wait its way out; it must abort one transaction (the **victim**). Engines **detect** deadlocks by finding cycles in a **wait-for graph**, or **prevent** them with ordering rules, or fall back to **timeouts**. As an application developer you reduce them with consistent lock order, short transactions, good indexes, and by retrying on the deadlock error.

## Explained simply

### The problem, before any jargon

A database lets many people work at once. To keep them from corrupting each other's data, it uses **locks**: when a transaction changes a row, it holds a lock on that row, and anyone else who wants to change it must wait until the first transaction finishes (commits or rolls back). That is normal and mostly harmless, because the holder eventually finishes.

The trouble starts when waiting goes in a circle. Transaction 1 holds row A and wants row B. Transaction 2 holds row B and wants row A. Each waits for the other to finish, and neither can finish until the other does. Waiting longer will never help. That standoff is a **deadlock**, and the only way out is for the database to cancel one of them.

### The picture to keep in your head

Two people meet in a narrow corridor. Each has stepped in and is waiting for the other to back out.

- The two people are **transactions**.
- The corridor squares each is standing on are **locks** they hold.
- A **wait-for graph** is the building manager's map: one dot per transaction, and an arrow `T1 -> T2` meaning "T1 is waiting for something T2 holds". A deadlock exists exactly when the arrows form a loop (a **cycle**).
- The manager watching the cameras is the **deadlock detector**. When she spots a loop she asks one person to go back. That person is the **victim**: their transaction is rolled back and their locks are released, so the other can walk through.
- A rule like "everyone enters through the north door first" is **lock ordering**: if everyone takes locks in the same order, a loop cannot form.
- "If you have been stuck for 50 seconds, go away" is a **timeout**. It also removes people who were merely waiting for a slow colleague, so it can abort healthy waits.

Where the picture breaks: the victim is not punished for doing anything wrong. The application is expected to retry the whole transaction, and it usually succeeds the second time.

### Step by step: two transfers in opposite order

Two accounts, id 1 and id 2, each with balance 100. Session 1 moves 10 from account 1 to 2. Session 2 moves 10 from account 2 to 1.

| Step | Session 1 | Session 2 | State |
| --- | --- | --- | --- |
| 1 | `UPDATE ... WHERE id = 1` | | S1 holds lock on row 1 |
| 2 | | `UPDATE ... WHERE id = 2` | S2 holds lock on row 2 |
| 3 | `UPDATE ... WHERE id = 2` | | S1 waits for S2 |
| 4 | | `UPDATE ... WHERE id = 1` | S2 waits for S1 |
| 5 | (waiting) | (waiting) | Cycle: S1 -> S2 -> S1 |
| 6 | | | Database aborts one session with a deadlock error |

In PostgreSQL the check runs only after a transaction has waited for `deadlock_timeout` (1 second by default), so you see the delay and then the error `deadlock detected` (SQLSTATE `40P01`). MySQL InnoDB checks immediately and reports error 1213. SQL Server reports error 1205.

The fix is to make both sessions touch rows in the same order, lowest id first:

```sql
BEGIN;
SELECT id FROM acct WHERE id IN (1, 2) ORDER BY id FOR UPDATE;
UPDATE acct SET bal = bal - 10 WHERE id = 1;
UPDATE acct SET bal = bal + 10 WHERE id = 2;
COMMIT;
```

Now whichever session gets row 1 first simply makes the other wait at step 1. Waiting happens, but there is no loop.

### Why all four conditions matter

A deadlock needs all four **Coffman conditions** at once: only one transaction can hold a lock (mutual exclusion), transactions hold locks while waiting for others (hold and wait), locks cannot be taken away by force (no preemption), and the waiting forms a circle (circular wait). Each strategy attacks one of them. Lock ordering removes the circle. Taking all locks at the start removes hold and wait. Detection plus abort is forced preemption after the fact.

### Prevention by age: wait-die and wound-wait

Some systems give every transaction a timestamp and decide by age. In **wait-die**, an older transaction asking for a lock held by a younger one waits, but a younger one asking an older one is aborted (it "dies"). In **wound-wait**, an older one asking a younger one aborts it (it "wounds"), and a younger one waits for an older. In both, waits only ever go one way in age, so a loop is impossible. The aborted transaction restarts with its original timestamp, so it eventually becomes the oldest and cannot starve.

### How to spot it

- Intermittent errors that mention "deadlock detected", error 1213 or 1205, or `ORA-00060`.
- Two code paths that update the same tables or rows in opposite order.
- A transaction that reads a row first and then updates it, while another does the same (both hold a read lock, then both try to upgrade).
- Updates with a filter on an unindexed column, which in InnoDB lock many rows.
- Long transactions that wait on a user or a network call while holding locks.

What to do: sort ids before locking, keep transactions short, lock what you will need up front, add indexes, and retry the whole transaction on a deadlock error with a jittered backoff. To investigate, log lock waits (`log_lock_waits` in PostgreSQL, `innodb_print_all_deadlocks` in MySQL) and read which statement held and which statement waited.

## Core idea

### The four conditions

A deadlock needs all four **Coffman conditions** at once:

1. **Mutual exclusion**: a lock (X) can be held by only one transaction.
2. **Hold and wait**: a transaction holds locks while waiting for others.
3. **No preemption**: locks cannot be forcibly taken, only released voluntarily.
4. **Circular wait**: T1 waits for T2, T2 waits for T1 (or a longer ring).

Remove any one and deadlock is impossible. Every handling strategy below attacks one of the four.

```mermaid
sequenceDiagram
  participant T1
  participant R as Rows A and B
  participant T2
  T1->>R: lock A (granted)
  T2->>R: lock B (granted)
  T1->>R: lock B (waits for T2)
  T2->>R: lock A (waits for T1)
  Note over T1,T2: Cycle T1 to T2 to T1, nobody can proceed
```

### The wait-for graph

The lock manager can model waiting as a directed graph: one node per transaction and an edge `Ti -> Tj` when Ti waits for a lock Tj holds. **A deadlock exists if and only if this graph has a cycle.** Detection means running cycle detection (DFS) either periodically or when a lock request would block.

```mermaid
flowchart LR
  T1 -->|"waits for B"| T2
  T2 -->|"waits for A"| T1
  T3 -->|"waits for C"| T4
```

T1 and T2 form a cycle; T3 to T4 is a plain wait and will resolve.

### Handling strategies

| Strategy | Idea | Condition attacked | Used by |
| --- | --- | --- | --- |
| **Detection and recovery** | Build the wait-for graph, find cycles, abort a victim | Circular wait (after the fact) | PostgreSQL, InnoDB, SQL Server, Oracle, Db2 |
| **Timeout** | Abort any transaction that waits longer than N | Detects only symptoms | InnoDB `innodb_lock_wait_timeout` (default 50 s), MySQL when detection is off |
| **Prevention by lock ordering** | Always take locks in a global order | Circular wait | Application convention |
| **Conservative 2PL** | Acquire all locks at start, or none | Hold and wait | Rare; needs known lock set |
| **Wait-die** | Older waits for younger; younger requesting from older is aborted ("dies") | No preemption (non-preemptive) | Textbook, some distributed systems |
| **Wound-wait** | Older requesting from younger aborts ("wounds") the younger; younger waits for older | Preemptive | Textbook, Spanner-style systems |
| **No-wait / try-lock** | Fail immediately if lock is busy (`NOWAIT`) | Hold and wait | Application choice |
| **Optimistic / MVCC reads** | Readers take no locks, so fewer waits | Fewer lock edges | All MVCC engines |

**Wait-die and wound-wait** use transaction timestamps (age). Both guarantee no cycles because waits always go in one direction in timestamp order (older to younger, or younger to older), and aborted transactions restart with their original timestamp so they eventually become the oldest and cannot starve.

| Scheme | Ti (older) requests lock held by Tj (younger) | Ti (younger) requests lock held by Tj (older) |
| --- | --- | --- |
| Wait-die | Ti waits | Ti aborts (dies) |
| Wound-wait | Tj is aborted (wounded) | Ti waits |

### Victim selection

When a cycle is found, one transaction must be rolled back. Typical criteria:

- **Cost to roll back**: fewest log records or rows modified. SQL Server picks the one cheapest to undo unless `SET DEADLOCK_PRIORITY` says otherwise. InnoDB prefers the transaction that changed the fewest rows.
- **Priority**: configured (SQL Server `LOW`, `NORMAL`, `HIGH` or numeric).
- **Age** (youngest, to avoid wasting long work), and **how many times** it has already been a victim (starvation avoidance).
- PostgreSQL aborts the transaction that ran the deadlock check, which is the one that waited for `deadlock_timeout` (default 1 s) first.

After the abort, the victim's locks are released and the others continue. The victim receives an error that the application must handle by retrying the whole transaction.

### Engine specifics

| Engine | Detection | Error | Related settings |
| --- | --- | --- | --- |
| PostgreSQL 16+ | Checks only after a lock waits `deadlock_timeout` (1 s) | SQLSTATE `40P01` `deadlock_detected` | `deadlock_timeout`, `log_lock_waits` |
| MySQL 8.4 InnoDB | Immediate wait-for graph on each lock wait | Error 1213 `ER_LOCK_DEADLOCK`, SQLSTATE `40001` | `innodb_deadlock_detect` (ON), `innodb_print_all_deadlocks`, `innodb_lock_wait_timeout` (50 s) |
| SQL Server | Lock monitor thread, checks every 5 s (faster when deadlocks are frequent) | Error 1205 | `DEADLOCK_PRIORITY`, system_health Extended Events session |
| Oracle | Detects, rolls back the **statement**, not the transaction | `ORA-00060` | Trace file written under the diag directory |

InnoDB can have `innodb_deadlock_detect` turned OFF for very high concurrency on hot rows (detection cost grows with queue length); then it relies on `innodb_lock_wait_timeout`.

### Typical causes in applications

- **Opposite order access**: one code path updates account A then B, another updates B then A.
- **Lock upgrade**: both transactions take S (or read) on a row and then try to upgrade to X.
- **Non-indexed updates**: an `UPDATE ... WHERE unindexed_col = ?` in InnoDB scans and locks many rows (and gaps), colliding with others.
- **Gap locks** in InnoDB REPEATABLE READ: two transactions take gap locks on the same range (compatible), then both insert into it (insert intention locks conflict with gap locks).
- **Foreign keys**: inserting a child takes a shared lock on the parent row; parent update/delete conflicts.
- **Bulk operations** touching rows in different order, for example `UPDATE ... WHERE id IN (...)` with different list order, or two batch jobs.
- **Long transactions** with user or network waits inside.
- **Unique index checks**: two inserts of the same key, then one rolls back.

### Avoidance checklist

1. Access tables and rows in one consistent order (sort IDs before locking: `SELECT ... WHERE id IN (...) ORDER BY id FOR UPDATE`).
2. Keep transactions short; do external calls outside them.
3. Take the strongest lock you will need at the start (`FOR UPDATE` instead of read then update).
4. Add indexes so statements lock only the rows they need.
5. Use a lower isolation level (READ COMMITTED reduces InnoDB gap locking) if correctness allows.
6. Use `NOWAIT`/`SKIP LOCKED` or lock timeouts (`SET lock_timeout = '2s'` in PostgreSQL) for queue-like work.
7. Retry deadlock victims with backoff and jitter.

## Example

### Reproducing a deadlock in PostgreSQL

```sql
CREATE TABLE acct (id int PRIMARY KEY, bal int);
INSERT INTO acct VALUES (1, 100), (2, 100);

-- Session 1                                  -- Session 2
BEGIN;                                        BEGIN;
UPDATE acct SET bal = bal - 10 WHERE id = 1;  UPDATE acct SET bal = bal - 10 WHERE id = 2;
UPDATE acct SET bal = bal + 10 WHERE id = 2;  -- waits for session 2
                                              UPDATE acct SET bal = bal + 10 WHERE id = 1;
                                              -- after ~1 s (deadlock_timeout), one session fails:
-- ERROR:  deadlock detected
-- DETAIL:  Process 4121 waits for ShareLock on transaction 8810; blocked by process 4130.
--          Process 4130 waits for ShareLock on transaction 8809; blocked by process 4121.
-- HINT:  See server log for query details.
-- SQLSTATE 40P01
```

Fix: always update the lower id first.

```sql
BEGIN;
SELECT id FROM acct WHERE id IN (1, 2) ORDER BY id FOR UPDATE;  -- fixed order for both sessions
UPDATE acct SET bal = bal - 10 WHERE id = 1;
UPDATE acct SET bal = bal + 10 WHERE id = 2;
COMMIT;
```

### Reading the InnoDB deadlock report

```sql
SHOW ENGINE INNODB STATUS\G
-- ------------------------
-- LATEST DETECTED DEADLOCK
-- ------------------------
-- *** (1) TRANSACTION: TRANSACTION 5012, ACTIVE 3 sec starting index read
-- UPDATE acct SET bal = bal + 10 WHERE id = 2
-- *** (1) HOLDS THE LOCK(S): RECORD LOCKS ... index PRIMARY ... lock_mode X locks rec but not gap
-- *** (1) WAITING FOR THIS LOCK TO BE GRANTED: ... index PRIMARY ... trx id 5012 lock_mode X locks rec but not gap
-- *** (2) TRANSACTION: ... (the other side, same structure)
-- *** WE ROLL BACK TRANSACTION (2)
```

How to read it: for each of the two transactions find (a) the statement, (b) the lock it holds, (c) the lock it waits for, and the index involved. The two "waiting for" and "holds" lines must reference each other's locks. Set `innodb_print_all_deadlocks=ON` to log every deadlock to the error log, since `SHOW ENGINE INNODB STATUS` keeps only the latest. In PostgreSQL, set `log_lock_waits = on` and read the `DETAIL` lines in the server log. In SQL Server, query the `system_health` Extended Events session for `xml_deadlock_report` and open the graph.

### Python: cycle detection and retry

```python
def find_cycle(wait_for):            # wait_for: {txn: set(txns it waits for)}
    WHITE, GREY, BLACK = 0, 1, 2
    color = {t: WHITE for t in wait_for}
    def dfs(u, path):
        color[u] = GREY
        for v in wait_for.get(u, ()):
            if color.get(v, WHITE) == GREY:
                return path + [u, v]                 # back edge => cycle
            if color.get(v, WHITE) == WHITE:
                found = dfs(v, path + [u])
                if found: return found
        color[u] = BLACK
        return None
    for t in list(wait_for):
        if color[t] == WHITE:
            c = dfs(t, [])
            if c: return c
    return None

print(find_cycle({"T1": {"T2"}, "T2": {"T1"}, "T3": {"T4"}, "T4": set()}))
# ['T1', 'T2', 'T1']   Time O(V + E)

import random, time
def run_with_retry(work, attempts=5):
    for i in range(attempts):
        try:
            return work()                            # the whole transaction function
        except DeadlockError:                        # map 40P01 / 1213 / 1205 to this type
            time.sleep(random.uniform(0, 0.05 * 2 ** i))   # jittered backoff
    raise
```

## Comparison of handling approaches

| Approach | Overhead | Wasted work | Needs app change | Starvation risk |
| --- | --- | --- | --- | --- |
| Detection (wait-for graph) | Graph upkeep, cycle search | Victim rolled back | Retry logic | Low with age-aware victim choice |
| Timeout | Almost none | Many false aborts on slow but healthy waits | Retry logic | Possible |
| Lock ordering | None at runtime | None | Discipline in every code path | None |
| Wait-die / wound-wait | Timestamp compare | Aborts without real cycle | Retry logic | None (timestamp kept) |
| Conservative 2PL | Lock set known up front | None | Predeclare locks | None |

## Pitfalls

- Not retrying. A deadlock error is a normal, expected outcome; the whole transaction must be re-run, not only the failed statement (Oracle is the exception: it rolls back just the statement).
- Treating a lock wait timeout as a deadlock. In MySQL a timeout is error 1205 (`ER_LOCK_WAIT_TIMEOUT`) and a deadlock is 1213; in SQL Server 1205 means deadlock. Waiting is not a cycle; look for the blocker with `performance_schema.data_lock_waits` or `pg_locks`.
- Ordering by "natural" order that differs between code paths (one sorts by name, another by id). Pick one canonical key.
- Missing indexes that make `UPDATE`/`DELETE` lock full ranges in InnoDB, creating surprise conflicts.
- Hot-row contention (a counter row updated by everyone) causes long queues and timeouts even without cycles; shard the counter or use batching.
- Setting a huge `innodb_lock_wait_timeout` or none: stuck sessions pile up and exhaust connections.
- Assuming MVCC means no deadlocks. Writers still lock rows; DDL, foreign keys and `FOR UPDATE` all participate.

> **Note:** Deadlocks cannot be eliminated entirely in a busy system, only made rare. Design for "deadlock happens, we retry" rather than "deadlock never happens."

## Revision questions

<details>
<summary>What are the necessary conditions for a deadlock and how does a database detect one?</summary>

Mutual exclusion, hold and wait, no preemption and circular wait. The DBMS keeps a wait-for graph (edge Ti to Tj if Ti waits for a lock held by Tj) and a cycle in it means deadlock. It runs cycle detection on lock waits or at intervals.

</details>

<details>
<summary>Compare wait-die and wound-wait.</summary>

Both use timestamps to avoid cycles. Wait-die is non-preemptive: an older transaction waits for a younger holder, while a younger requester aborts. Wound-wait is preemptive: an older requester aborts the younger holder, while a younger requester waits. Aborted transactions restart with the same timestamp so they cannot starve.

</details>

<details>
<summary>How does a DBMS choose which transaction to abort?</summary>

Usually the one that is cheapest to roll back (least work or log), subject to configured priority, and sometimes the youngest, with starvation counters to avoid repeatedly picking the same one. PostgreSQL aborts the transaction whose deadlock check fired.

</details>

<details>
<summary>Two services update the same two rows and keep deadlocking in production. What do you do?</summary>

Find the statements in the deadlock report, then make both paths lock rows in the same canonical order (for example sorted by primary key), shorten the transactions, check indexes so only needed rows are locked, and add retry with backoff for the residual cases.

</details>

<details>
<summary>What is the difference between a deadlock and a lock wait timeout?</summary>

A deadlock is a cycle of waits that can never resolve and is resolved by aborting a victim. A lock wait timeout means one transaction waited too long for a lock that may eventually be released; no cycle exists. Both surface as errors the application should handle.

</details>

## Related

- [[concurrency-control]] for the lock modes and 2PL that create these waits
- [[isolation-anomalies]] for `FOR UPDATE`, `NOWAIT` and `SKIP LOCKED` usage
- [[acid-and-transactions]] for rollback and atomicity of the victim
- [[recovery-and-wal]] for how the aborted transaction is undone
- [[backend/transactions-isolation]] for the application-side view of retries
- [[backend/resilience-patterns]] for retry with backoff and jitter
