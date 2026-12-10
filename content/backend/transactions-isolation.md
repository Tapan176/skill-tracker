---
title: "Transactions and isolation levels"
summary: "What goes wrong when transactions run at the same time (dirty reads, non-repeatable reads, phantoms, lost updates, write skew), how isolation levels and MVCC prevent each one in PostgreSQL, row locks and deadlocks, and pessimistic versus optimistic concurrency with retries."
parent: databases-relational
order: 20
level: advanced
tags: [database]
updated: 2026-12-09
sources:
  - https://www.postgresql.org/docs/current/transaction-iso.html
  - https://www.postgresql.org/docs/current/mvcc-intro.html
  - https://www.postgresql.org/docs/current/explicit-locking.html
  - https://www.postgresql.org/docs/current/sql-select.html#SQL-FOR-UPDATE-SHARE
  - https://www.postgresql.org/docs/current/errcodes-appendix.html
  - https://dev.mysql.com/doc/refman/8.4/en/innodb-transaction-isolation-levels.html
  - https://www.microsoft.com/en-us/research/publication/a-critique-of-ansi-sql-isolation-levels/
---

## TL;DR

When many transactions run at once, they can see or overwrite each other's work in surprising ways: **dirty reads**, **non-repeatable reads**, **phantoms**, **lost updates** and **write skew**. The **isolation level** decides which of these the database prevents. PostgreSQL defaults to **Read Committed**, where each statement sees a fresh snapshot, so read-then-write logic can silently lose updates. You protect it with atomic `UPDATE ... SET x = x - 1`, row locks (`SELECT ... FOR UPDATE`), optimistic **version columns**, or the stronger **Repeatable Read** and **Serializable** levels, which abort conflicting transactions with error `40001` that your code must **retry**.

## Explained simply

### The problem, before any jargon

A database serves many users at once. If it ran their transactions strictly one after another, every result would be correct, but throughput would be terrible: one slow report would block every checkout. So databases run transactions **at the same time** and interleave their reads and writes. Interleaving is fast but can produce results no one-at-a-time order would give. Each kind of wrong result has a name, and together they are called **anomalies**.

An **isolation level** is a setting that says which anomalies you will tolerate in exchange for speed. Higher levels make more transactions wait or fail so that fewer anomalies are possible. **Serializable**, the strongest, promises the result is the same as *some* one-at-a-time order.

### The picture to keep in your head

Imagine a shared whiteboard of numbers and several people, each doing their own task, walking up to read and write on it.

- **Dirty read**: you copy a number someone has just written, but they wipe it off because they changed their mind. You acted on a value that officially never existed.
- **Non-repeatable read**: you read a balance, think for a minute, read it again, and someone changed it in between. Same row, two answers within one transaction.
- **Phantom**: you count the sticky notes on the "pending orders" shelf, count again, and there is a new note. No existing row changed; the *set* of matching rows did.
- **Lost update**: you and a colleague both read "balance 100", each subtract something in your heads, and each write your own answer. The second answer wipes out the first.
- **Read skew**: you read account A, someone moves money from A to B and commits, then you read B. Your two numbers come from different moments, so money seems to vanish.
- **Write skew**: two people each check "at least two doctors are on call", each sees two, and each goes home. They changed different lines, so nobody saw a clash, yet the rule "at least one on call" is now broken.

A **snapshot** is a photo of the whiteboard: which changes had been committed at a certain moment. PostgreSQL keeps old row versions so anyone with an older photo can still read them (this is **MVCC**, multi-version concurrency control), so readers and writers do not block each other. A **lock** is holding the marker pen: others who want to write that line wait until you hand it back.

### Step by step: a lost update happening

Table `accounts`, row 1 with `balance = 100`. Two requests run at the same time under **Read Committed** (PostgreSQL's default) and both use "read, compute in the app, write back". One debits 30, the other debits 20.

| Time | Transaction T1 | Transaction T2 | balance in the table |
| --- | --- | --- | --- |
| 1 | `SELECT balance` returns 100 | | 100 |
| 2 | | `SELECT balance` returns 100 | 100 |
| 3 | app computes 100 - 30, `UPDATE ... SET balance = 70` | | 70 (uncommitted) |
| 4 | `COMMIT` | | 70 |
| 5 | | app computes 100 - 20, `UPDATE ... SET balance = 80` | 80 |
| 6 | | `COMMIT` | 80 |

Both debits "succeeded", so the right answer is 50, but the table says 80. No error appeared, which makes this bug dangerous. Three cures:

1. Do the arithmetic inside the database: `SET balance = balance - 20`. When T2's update has to wait for T1, PostgreSQL re-reads the latest row (70) and applies the change to that, giving 50.
2. Lock the row when reading: `SELECT ... FOR UPDATE`. T2 waits at time 2, then reads 70.
3. Use **Repeatable Read** or Serializable. T2 is not allowed to overwrite a change it never saw: it gets an error and must start again.

### Step by step: write skew, the one that surprises people

Rule: at least one doctor must be on call. Alice and Bob are both on call. Both click "go off call" at the same moment under Repeatable Read, where each transaction reads from one snapshot taken at its first statement.

1. T1 (Alice) counts on-call doctors in its snapshot: 2. Safe to leave.
2. T2 (Bob) counts in its own snapshot: also 2. Safe to leave.
3. T1 updates Alice's row to off call. T2 updates Bob's row to off call.
4. Repeatable Read only rejects a transaction when two of them write **the same row**. These are different rows, so both commit.
5. Zero doctors are on call.

Each transaction was correct alone; the combination is wrong. Only Serializable catches this automatically: PostgreSQL tracks who read and wrote what, notices the pattern, and rejects one of the two. Otherwise you must create a real conflict, for example by locking the rows that encode the rule.

### The levels as a ladder

1. **Read Uncommitted**: in the SQL standard you may see other people's unfinished writes. PostgreSQL accepts the name but treats it as Read Committed.
2. **Read Committed**: you only see committed data, but each statement takes a fresh snapshot, so two reads in one transaction can disagree. The default in PostgreSQL.
3. **Repeatable Read**: the whole transaction reads from one snapshot. Values do not change under you, and a second writer to the same row is rejected. Still allows write skew. (MySQL InnoDB uses this as its default, with different locking rules.)
4. **Serializable**: the outcome matches a one-at-a-time order. PostgreSQL rejects one transaction when it detects a dangerous pattern.

When PostgreSQL rejects a transaction at the two upper levels, it raises error code **40001** ("could not serialize access"). It means "start the whole transaction again", so code that uses these levels needs a **retry loop**.

### Locks, deadlocks and the optimistic alternative

Locking first and asking questions later is called **pessimistic** concurrency. It works well for short transactions on busy rows such as stock or seats. Its danger is the **deadlock**: T1 holds row 1 and waits for row 2 while T2 holds row 2 and waits for row 1. PostgreSQL notices after about a second, aborts one with error 40P01, and lets the other finish. Locking rows in a fixed order (lowest ID first) prevents it.

**Optimistic** concurrency assumes clashes are rare. Each row carries a `version` number; you update `WHERE id = 1 AND version = 7`. If zero rows change, someone else saved first, so you reload and try again. This suits a user editing a form for minutes, where holding a lock that long would hurt everyone.

### How to spot it

- Code that reads a value, decides or computes in the application, then writes it back: ask what happens if another request runs between the read and the write.
- Totals occasionally slightly off under load, with no errors logged.
- A business rule that spans several rows ("at least one", "no overlapping bookings") checked by a `SELECT` before an `INSERT` or `UPDATE`.
- Errors mentioning 40001, "could not serialize access", or 40P01 "deadlock detected": your code needs a retry, or a consistent lock order.

## Core idea

### Why isolation matters

**Isolation** is the "I" in ACID (see [[databases-relational]]): concurrent transactions should not interfere with each other. Perfect isolation, called **serializability**, means the result is the same as if the transactions had run one after another in some order. Achieving that costs throughput, so databases offer weaker **isolation levels** that allow some anomalies in exchange for speed and fewer aborts.

A **concurrency anomaly** (or **read phenomenon**) is a result that could never happen if the transactions ran one at a time.

### The anomalies

Assume two transactions, T1 and T2, and an account with balance 100.

| Anomaly | What happens | Example |
| --- | --- | --- |
| **Dirty read** | T1 reads data T2 wrote but has not committed | T2 sets balance to 0, T1 reads 0, T2 rolls back: T1 acted on a value that never existed |
| **Non-repeatable read** | T1 reads a row twice and gets different values because T2 committed in between | T1 reads 100, T2 commits 80, T1 reads 80 |
| **Phantom read** | T1 runs the same query twice and the *set* of rows changes because T2 inserted or deleted matching rows | `count(*) WHERE status='pending'` returns 5, then 6 |
| **Read skew** | T1 reads two related rows at different moments and sees an inconsistent combination | Reads account A before a transfer and account B after it: money appears to vanish |
| **Lost update** | Both read the same value, both compute a new value, the second write overwrites the first | Both read 100; T1 writes 100-30=70, T2 writes 100-20=80; final 80, the 30 debit is lost |
| **Write skew** | Both read an overlapping set, each updates a *different* row based on what it read; together they break a rule neither broke alone | Two on-call doctors each see "2 on call" and each goes off call: now 0 on call |

### Isolation levels: the standard versus PostgreSQL

The SQL standard defines four levels by which of the first three phenomena they allow. Real databases differ, so always check yours.

| Level | Dirty read | Non-repeatable read | Phantom | Lost update | Write skew |
| --- | --- | --- | --- | --- | --- |
| Read Uncommitted (standard) | Possible | Possible | Possible | Possible | Possible |
| **Read Committed** (PostgreSQL default) | Prevented | Possible | Possible | Possible (read-then-write) | Possible |
| **Repeatable Read** in PostgreSQL | Prevented | Prevented | Prevented | Prevented: second writer gets an error | Possible |
| **Serializable** in PostgreSQL | Prevented | Prevented | Prevented | Prevented | Prevented: one transaction gets an error |

PostgreSQL facts worth memorising:

- `READ UNCOMMITTED` is accepted but behaves exactly like Read Committed: PostgreSQL never shows dirty data.
- PostgreSQL's Repeatable Read is **snapshot isolation**, which is stronger than the standard requires (no phantoms).
- Serializable uses **SSI** (Serializable Snapshot Isolation, since PostgreSQL 9.1): transactions run without extra blocking, while the database tracks read/write dependencies and aborts one transaction if a dangerous pattern appears.
- MySQL's InnoDB, for comparison, defaults to **Repeatable Read** and uses **gap locks** for locking reads; its plain reads use a snapshot, but its rules for `UPDATE` differ from PostgreSQL's. Do not assume behaviour carries over between databases.

### How PostgreSQL implements it: MVCC and snapshots

**MVCC** (multi-version concurrency control) means an `UPDATE` does not overwrite a row in place: it writes a **new row version** and marks the old one as expired by that transaction ID. Each transaction reads using a **snapshot**, a record of which transactions had committed at a certain moment, and sees only row versions visible in that snapshot. Old versions are later cleaned up by **VACUUM**.

The levels differ in **when the snapshot is taken**:

- **Read Committed**: a new snapshot at the start of **each statement**. Two `SELECT`s in one transaction can see different data.
- **Repeatable Read** and **Serializable**: one snapshot at the **first statement** of the transaction, used until it ends.

The big benefit: **readers never block writers and writers never block readers**. Only two writers touching the same row wait for each other.

What happens when two transactions update the same row:

- In **Read Committed**, the second `UPDATE` waits for the first to commit, then **re-reads the latest version** of the row and applies its change to that. So `SET balance = balance - 20` is safe, but a value computed earlier in application code is not.
- In **Repeatable Read / Serializable**, the second `UPDATE` waits, and if the first commits, fails with `ERROR: could not serialize access due to concurrent update` (SQLSTATE **40001**, `serialization_failure`). The application must retry the whole transaction.

```mermaid
sequenceDiagram
    participant T1 as T1 Read Committed
    participant DB as Row balance 100
    participant T2 as T2
    T1->>DB: SELECT balance, sees 100
    T2->>DB: SELECT balance, sees 100
    T1->>DB: UPDATE SET balance = 70, app computed 100 - 30
    T1->>DB: COMMIT
    T2->>DB: UPDATE SET balance = 80, app computed 100 - 20
    T2->>DB: COMMIT
    Note over DB: Final 80. The 30 debit is lost.
```

### Locks

Besides snapshots, databases use **locks**: markers that make other transactions wait.

**Row-level locks** are taken automatically by `UPDATE` and `DELETE`, or explicitly with a **locking read**:

| Clause | Effect |
| --- | --- |
| `SELECT ... FOR UPDATE` | Lock selected rows as if about to update them; other `FOR UPDATE`, `UPDATE`, `DELETE` on them wait |
| `FOR NO KEY UPDATE` | Weaker; what plain `UPDATE` takes when not changing key columns; does not block foreign key checks |
| `FOR SHARE` | Others may read-lock too, but not modify |
| `NOWAIT` | Fail immediately instead of waiting |
| `SKIP LOCKED` | Skip rows locked by others: the standard way to build a job queue in PostgreSQL |

**Table-level locks** are taken by DDL (`ALTER TABLE` takes the strongest, `ACCESS EXCLUSIVE`, which blocks even reads) and can be requested with `LOCK TABLE`. **Advisory locks** (`pg_advisory_xact_lock(key)`) lock an application-defined number, useful for "only one worker runs this job at a time".

A **deadlock** occurs when T1 holds a lock T2 needs while T2 holds a lock T1 needs. PostgreSQL detects it (after `deadlock_timeout`, default 1 second), aborts one transaction with SQLSTATE `40P01`, and lets the other continue. Prevent deadlocks by always locking rows in a consistent order (for example by ascending ID).

```mermaid
flowchart LR
    T1[T1] -->|holds| A["Row account 1"]
    T2[T2] -->|holds| B["Row account 2"]
    T1 -.->|waits for| B
    T2 -.->|waits for| A
```

### Pessimistic versus optimistic concurrency

| | Pessimistic | Optimistic |
| --- | --- | --- |
| Idea | Assume conflicts; lock first | Assume conflicts are rare; detect them at write time |
| How | `SELECT ... FOR UPDATE`, then update, then commit | A `version` column (or `updated_at`): `UPDATE ... WHERE id = $1 AND version = $2`; zero rows updated means someone else won |
| Cost | Waiting; risk of deadlocks; locks held across slow code hurt everyone | Wasted work and a retry (or a "please reload" message) when conflicts happen |
| Best for | High contention on hot rows, short transactions (stock, seat booking) | Low contention, long user think-time (editing a document in a form) |

Optimistic concurrency fits HTTP APIs well: send the version as an `ETag`, require `If-Match` on `PUT`/`PATCH`, and return `412 Precondition Failed` when it no longer matches (see [[rest-api-design]]).

### Choosing a strategy

```mermaid
flowchart TD
    S["Read then write the same data?"] -->|no| RC[Read Committed is fine]
    S -->|yes| Q{"Can it be one atomic statement?"}
    Q -->|yes| AT["UPDATE SET x = x - n WHERE x >= n"]
    Q -->|no| C{"Contention on hot rows?"}
    C -->|high| PL["SELECT FOR UPDATE, short transaction"]
    C -->|low or user edits| OP[Version column, retry or 412]
    S -->|rule spans many rows| SR["Serializable plus retry loop"]
```

Whichever you choose: keep transactions short, never wait for user input or slow HTTP calls inside one, and set timeouts (`lock_timeout`, `statement_timeout`, `idle_in_transaction_session_timeout`) so one stuck session cannot freeze the system.

## Example

You need two terminals connected to the same PostgreSQL database (see [[databases-relational]] for a Docker command). Call them **A** and **B**, and run statements in the order shown. These were tested on PostgreSQL 16.

```sql
-- Setup (either terminal)
CREATE TABLE accounts (
  id      int PRIMARY KEY,
  owner   text NOT NULL,
  balance numeric(12,2) NOT NULL CHECK (balance >= 0),
  version int NOT NULL DEFAULT 1                  -- for optimistic locking later
);
INSERT INTO accounts VALUES (1, 'Asha', 100), (2, 'Ben', 50);
```

### 1. Non-repeatable read: Read Committed versus Repeatable Read

```sql
-- A
BEGIN;                                            -- default: READ COMMITTED
SELECT balance FROM accounts WHERE id = 1;        -- 100

-- B (autocommit)
UPDATE accounts SET balance = 80 WHERE id = 1;

-- A
SELECT balance FROM accounts WHERE id = 1;        -- new snapshot per statement: 80
COMMIT;

BEGIN ISOLATION LEVEL REPEATABLE READ;
SELECT balance FROM accounts WHERE id = 1;        -- snapshot taken here: 80

-- B
UPDATE accounts SET balance = 60 WHERE id = 1;

-- A
SELECT balance FROM accounts WHERE id = 1;        -- still 80: same snapshot
COMMIT;
```

Expected output in terminal A (the four `SELECT`s, in order):

```text
 balance
---------
  100.00
 balance
---------
   80.00
 balance
---------
   80.00
 balance
---------
   80.00
```

Under Read Committed the value changed inside one transaction. Under Repeatable Read the second read ignored B's committed change, so reports and multi-step calculations see one consistent picture. (After this, the real balance is 60.)

### 2. Lost update and three ways to prevent it

First reset: `UPDATE accounts SET balance = 100 WHERE id = 1;`

The bug: application code reads the balance, subtracts in code, and writes the result back.

```sql
-- A
BEGIN;
SELECT balance FROM accounts WHERE id = 1;            -- 100; app computes 100 - 30 = 70
-- B
BEGIN;
SELECT balance FROM accounts WHERE id = 1;            -- 100; app computes 100 - 20 = 80
-- A
UPDATE accounts SET balance = 70 WHERE id = 1; COMMIT;
-- B
UPDATE accounts SET balance = 80 WHERE id = 1; COMMIT;
SELECT balance FROM accounts WHERE id = 1;
```

Expected output of the final `SELECT`:

```text
 balance
---------
   80.00
```

Both debits "succeeded", but the 30 debit vanished. Three fixes (reset to 100 before each):

```sql
-- Fix 1: atomic update. The database re-reads the latest row under Read Committed.
UPDATE accounts SET balance = balance - 30 WHERE id = 1 AND balance >= 30;
-- (run the -20 version in B at the same time; result is always 50)

-- Fix 2: pessimistic lock. B's SELECT ... FOR UPDATE waits until A commits,
-- then returns the new value 70, so B computes 70 - 20 = 50.
BEGIN;
SELECT balance FROM accounts WHERE id = 1 FOR UPDATE;
UPDATE accounts SET balance = 70 WHERE id = 1;
COMMIT;

-- Fix 3: Repeatable Read. The second writer is rejected instead of overwriting.
-- A
BEGIN ISOLATION LEVEL REPEATABLE READ;
SELECT balance FROM accounts WHERE id = 1;            -- 100
-- B (autocommit, runs while A is open)
UPDATE accounts SET balance = balance - 20 WHERE id = 1;
-- A
UPDATE accounts SET balance = balance - 30 WHERE id = 1;
```

Expected output for fix 3 in terminal A:

```text
ERROR:  could not serialize access due to concurrent update
```

A's transaction is now aborted (only `ROLLBACK` is accepted), the balance is 80 from B's change, and A's code must retry from `BEGIN`, this time seeing 80 and producing 50.

### 3. Write skew, Serializable, and a retry loop

A hospital rule: at least one doctor must stay on call. Each doctor's app checks the count, then takes that doctor off call.

```sql
CREATE TABLE doctors (name text PRIMARY KEY, on_call boolean NOT NULL);
INSERT INTO doctors VALUES ('alice', true), ('bob', true);

-- A (Alice)                                   -- B (Bob), interleaved
BEGIN ISOLATION LEVEL REPEATABLE READ;         -- BEGIN ISOLATION LEVEL REPEATABLE READ;
SELECT count(*) FROM doctors WHERE on_call;    -- SELECT count(*) FROM doctors WHERE on_call;
-- both see 2, so both think it is safe
UPDATE doctors SET on_call = false WHERE name = 'alice';
                                               -- UPDATE doctors SET on_call = false WHERE name = 'bob';
COMMIT;                                        -- COMMIT;
SELECT * FROM doctors;
```

Expected output with Repeatable Read (the rule is broken; no error, because they updated different rows):

```text
 name  | on_call
-------+---------
 alice | f
 bob   | f
```

Reset both to `true` and repeat with `BEGIN ISOLATION LEVEL SERIALIZABLE;` in both terminals. Expected output in the second transaction to finish:

```text
ERROR:  could not serialize access due to read/write dependencies among transactions
DETAIL:  Reason code: Canceled on identification as a pivot, during write.
HINT:  The transaction might succeed if retried.
```

The final table has exactly one doctor off call. When the rejected doctor's app retries, it sees a count of 1 and refuses. Serializable is only safe with a **retry loop** in application code. In Python with psycopg 3 (`pip install "psycopg[binary]"`):

```python
# go_off_call.py  -  run: python go_off_call.py alice   (and bob, at the same time)
import random
import sys
import time
import psycopg
from psycopg import errors

DSN = "postgresql://postgres:secret@localhost:5432/shop"

def go_off_call(conn, name):
    with conn.transaction():                         # BEGIN ... COMMIT, or ROLLBACK on exception
        conn.execute("SET TRANSACTION ISOLATION LEVEL SERIALIZABLE")
        on_call = conn.execute("SELECT count(*) FROM doctors WHERE on_call").fetchone()[0]
        if on_call < 2:
            return "refused: you are the last doctor on call"
        time.sleep(1)                                # widen the race window for the demo
        conn.execute("UPDATE doctors SET on_call = false WHERE name = %s", (name,))
        return "ok: off call"

def with_retries(fn, *args, attempts=5):
    for attempt in range(1, attempts + 1):
        try:
            return fn(*args)
        except (errors.SerializationFailure, errors.DeadlockDetected):  # SQLSTATE 40001, 40P01
            time.sleep(random.uniform(0.05, 0.2) * attempt)            # backoff with jitter
    raise RuntimeError("gave up after retries")

with psycopg.connect(DSN, autocommit=True) as conn:  # autocommit: transaction() controls BEGIN
    print(sys.argv[1], "->", with_retries(go_off_call, conn, sys.argv[1]))
```

Expected output, running both at once after resetting both doctors to `true` (which one wins can vary):

```text
alice -> ok: off call
bob -> refused: you are the last doctor on call
```

For a single-row conflict such as editing a profile, optimistic locking with the `version` column is often simpler:

```sql
-- the client loaded the row when version was 1
UPDATE accounts SET owner = 'Asha R', version = version + 1
WHERE id = 1 AND version = 1;     -- UPDATE 1 the first time, UPDATE 0 if someone changed it
```

An `UPDATE 0` result means "someone else saved first": reload and try again, or return `412 Precondition Failed` from your API.

## Pitfalls

- **Read-modify-write in application code under Read Committed.** Reading a value, changing it in code, and writing it back loses concurrent updates. Use an atomic `UPDATE ... SET x = x + n`, `SELECT ... FOR UPDATE`, or a version check.
- **Raising the isolation level without retry logic.** Repeatable Read and Serializable work by aborting transactions with `40001`. Without a retry loop, users simply see errors. Retry the whole transaction (not just the failed statement) a few times with jittered backoff.
- **Assuming Repeatable Read prevents everything.** It still allows write skew. Use Serializable, explicit locks on the rows that encode the rule, or a constraint (unique, exclusion) that expresses the rule directly.
- **Long transactions.** Holding a transaction open while calling an external API or waiting for a user keeps locks, blocks VACUUM from cleaning old row versions, and increases conflicts. Do slow work outside the transaction; set `idle_in_transaction_session_timeout`.
- **Locking rows in inconsistent order.** Transfers that lock "from" then "to" deadlock when two transfers go in opposite directions. Lock in a fixed order (for example `ORDER BY id ... FOR UPDATE`).
- **Doing non-database side effects inside a retried transaction.** If you send an email and then the transaction is retried, the email goes twice. Send side effects after commit, or use an outbox table.
- **Assuming all databases behave like PostgreSQL.** MySQL InnoDB's default is Repeatable Read with different locking rules; SQL Server's default Read Committed uses locks unless snapshot options are enabled. Read your database's isolation docs.
- **Forgetting `SKIP LOCKED` for job queues.** Workers polling `SELECT ... FOR UPDATE` on the same "next job" row all queue behind each other. `FOR UPDATE SKIP LOCKED LIMIT 1` lets each worker grab a different job.

> **Note:** Under PostgreSQL's default Read Committed, each statement is consistent but the transaction as a whole is not. Any time your code reads data, decides something, and then writes, ask: "what if another transaction changes this in between?", and pick an atomic update, a lock, a version check, or Serializable with retries.

## Revision questions

<details>
<summary>Name the anomalies prevented by PostgreSQL's Read Committed, Repeatable Read and Serializable levels.</summary>

Read Committed prevents dirty reads only. Repeatable Read (snapshot isolation) also prevents non-repeatable reads, phantoms and lost updates (by aborting the second writer). Serializable additionally prevents write skew and every other serialization anomaly by aborting one of the conflicting transactions.

</details>

<details>
<summary>Why does UPDATE accounts SET balance = balance - 20 not lose updates under Read Committed, while computing the new balance in application code does?</summary>

Under Read Committed, an `UPDATE` that finds the row locked waits for the other transaction, then re-evaluates against the latest committed version, so `balance - 20` applies to the current value. A value computed in application code was based on an older read and simply overwrites whatever is there.

</details>

<details>
<summary>What is write skew, and why does Repeatable Read not catch it?</summary>

Two transactions read an overlapping set of rows, then each updates a different row based on what it read, together violating a rule (such as "at least one doctor on call"). Repeatable Read only detects two transactions writing the same row; since the writes touch different rows, both commit.

</details>

<details>
<summary>What would happen if two transfers, 1 to 2 and 2 to 1, each locked their "from" account first and then their "to" account?</summary>

Each could lock its "from" row and then wait for the other's row: a deadlock. PostgreSQL would detect it after about a second and abort one transaction with `40P01`. Locking both rows in ascending ID order avoids it.

</details>

<details>
<summary>When would you choose optimistic concurrency over SELECT ... FOR UPDATE?</summary>

When conflicts are rare and there is long think time, such as a user editing a form: you cannot hold a database lock for minutes. Store a version, update with `WHERE version = $old`, and on zero rows updated ask the user to reload (or return `412`). Pessimistic locks suit short transactions on heavily contended rows.

</details>

<details>
<summary>Practical: write the SQL a worker uses to claim one pending job from a jobs(id, status, created_at) table without blocking other workers.</summary>

```sql
BEGIN;
SELECT id FROM jobs
WHERE status = 'pending'
ORDER BY created_at
LIMIT 1
FOR UPDATE SKIP LOCKED;
-- process, then:
UPDATE jobs SET status = 'done' WHERE id = $1;
COMMIT;
```

`SKIP LOCKED` makes each worker skip jobs already claimed by others instead of waiting.

</details>

## Related

- [[databases-relational]]
- [[sql-indexes-queries]]
- [[nosql]]
- [[message-queues]]
- [[system-design]]
- [[golang/databases-go]]
