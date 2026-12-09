---
title: "Isolation levels and anomalies"
summary: "The SQL isolation levels and every anomaly they allow or prevent: dirty, non-repeatable and phantom reads, lost update, write skew, read skew. Covers snapshot isolation, SSI, SELECT FOR UPDATE and per-engine defaults."
parent: acid-and-transactions
order: 20
level: advanced
tags: [dbms, isolation, transactions, anomalies]
updated: 2026-12-09
sources:
  - https://www.postgresql.org/docs/current/transaction-iso.html
  - https://dev.mysql.com/doc/refman/8.4/en/innodb-transaction-isolation-levels.html
  - https://arxiv.org/abs/cs/0701157
  - https://www.microsoft.com/en-us/research/wp-content/uploads/2016/02/tr-95-51.pdf
  - https://jepsen.io/consistency
---

## TL;DR

**Isolation** controls how much one running transaction can see of the work of others. Stronger levels prevent more **anomalies** (odd results caused by interleaving) but cost concurrency. The SQL standard defines four levels in terms of three anomalies, but real engines differ: PostgreSQL default is READ COMMITTED, MySQL InnoDB default is REPEATABLE READ, and **snapshot isolation** still allows **write skew**. Only SERIALIZABLE prevents everything.

## Explained simply

### The problem, before any jargon

A database serves many users at once. If it ran their transactions strictly one after another, every result would be correct, but throughput would be terrible: one slow report would block every checkout. So databases run transactions **at the same time** and interleave their reads and writes. Interleaving is fast but can produce results that no one-at-a-time order would ever give. Each kind of wrong result has a name, and these are called **anomalies**.

An **isolation level** is a setting that says which anomalies you are willing to tolerate in exchange for speed. Lower levels let more weirdness through and rarely block or abort. Higher levels block or abort more transactions so that fewer anomalies are possible. **Serializable**, the strongest, promises the result is the same as *some* one-at-a-time order.

### The picture to keep in your head

Imagine a shared whiteboard of numbers and several people, each working on their own task, walking up to read and write on it.

- **Dirty read**: you copy a number someone has just written, but they then wipe it off because they changed their mind. You acted on a value that officially never existed.
- **Non-repeatable read**: you read a price, think for a minute, read it again, and someone changed it in between. Same row, two answers within one transaction.
- **Phantom**: you count how many sticky notes are on the "pending orders" shelf, count again, and there is a new note. No existing row changed; the *set* of matching rows did.
- **Lost update**: you and a colleague both read "stock = 10", each subtract one in your heads, and both write "9". Two sales happened but the board says one did.
- **Read skew**: you read account A, someone moves money from A to B and commits, then you read B. Your two numbers come from different moments, so the total looks wrong.
- **Write skew**: two people each check "at least two guards are on duty", each sees two, and each goes home. They wrote different notes, so no one saw a clash, yet the rule "at least one guard" is now broken.

### Step by step: a lost update happening

Table `inventory(id, qty)`, one row with `qty = 10`. Two checkout requests run at the same time under READ COMMITTED and both use "read, compute in the app, write back".

| Time | Transaction T1 | Transaction T2 | qty in the table |
| --- | --- | --- | --- |
| 1 | `SELECT qty` returns 10 | | 10 |
| 2 | | `SELECT qty` returns 10 | 10 |
| 3 | `UPDATE ... SET qty = 9` | | 9 (uncommitted) |
| 4 | `COMMIT` | | 9 |
| 5 | | `UPDATE ... SET qty = 9` | 9 |
| 6 | | `COMMIT` | 9 |

Two items sold, stock went down by one. Nothing crashed and no error appeared, which is what makes this bug dangerous. The cures are: do the arithmetic inside the database (`SET qty = qty - 1`), lock the row when reading (`SELECT ... FOR UPDATE`, so T2 waits at time 2), or use a level that aborts T2 at time 5 and retry it.

### Step by step: write skew, the one that surprises people

Rule: at least one doctor must be on call. Alice and Bob are both on call. Both click "go off call" at the same moment under **snapshot isolation** (where each transaction reads from a photo of the database taken when it started).

1. T1 (Alice) counts on-call doctors in its snapshot: 2. Safe to leave.
2. T2 (Bob) counts in its own snapshot: also 2. Safe to leave.
3. T1 updates Alice's row to off call. T2 updates Bob's row to off call.
4. Snapshot isolation only aborts a transaction when two of them write **the same row**. These are different rows, so both commit.
5. Zero doctors are on call.

Each transaction was correct on its own; the combination is wrong. Only **serializable** prevents this automatically. Otherwise you must create a real conflict, for example by locking a shared "ward" row with `FOR UPDATE` in both transactions.

### The levels as a ladder

1. **Read uncommitted**: you may see other people's unfinished writes. Almost never what you want.
2. **Read committed**: you only see committed data, but each statement may see a newer state than the previous one. The default in PostgreSQL, Oracle and SQL Server.
3. **Repeatable read / snapshot**: the whole transaction reads from one consistent photo. Values do not change under you. Still allows write skew. The default in MySQL InnoDB.
4. **Serializable**: the database guarantees the outcome matches a one-at-a-time order, by locking ranges or by detecting dangerous patterns and aborting one transaction. Your code must be ready to **retry** aborted transactions.

### The one habit to build

Do not memorise only the table of levels. For each piece of code that reads data and then writes based on it, ask: "what if another transaction changed what I read before I commit?" If the answer is "something breaks", fix it with an atomic update, a row lock, a constraint, or serializable plus retry.

## Core idea

### Why levels exist

Full serializability (see [[concurrency-control]]) is expensive: more blocking or more aborts. Most applications tolerate some anomalies, so databases let you pick a point on the spectrum per transaction. The decision is a trade: correctness guarantees against throughput and retry complexity.

### The anomalies, one by one

Notation: `r1[x]` is T1 reading x, `w2[x]` is T2 writing x, `c1` is T1 committing.

| Anomaly | What happens | Minimal history |
| --- | --- | --- |
| **Dirty write** | T2 overwrites a value T1 wrote but has not committed | `w1[x] w2[x] ...` |
| **Dirty read** | T2 reads uncommitted data from T1; T1 later aborts | `w1[x] r2[x] a1` |
| **Non-repeatable (fuzzy) read** | T1 reads a row twice and gets different values because T2 committed an update in between | `r1[x] w2[x] c2 r1[x]` |
| **Phantom read** | T1 runs the same range query twice and gets different **sets of rows** because T2 inserted or deleted matching rows | `r1[P] w2[y in P] c2 r1[P]` |
| **Lost update** | T1 and T2 both read x, then both write based on the old value; one write is overwritten | `r1[x] r2[x] w1[x] w2[x] c1 c2` |
| **Read skew** | T1 reads x, T2 updates x and y and commits, T1 reads y: T1 sees an inconsistent pair | `r1[x] w2[x] w2[y] c2 r1[y]` |
| **Write skew** | Two transactions read overlapping data, each writes a different item, and together they break an invariant | `r1[x,y] r2[x,y] w1[x] w2[y]` |
| **Read-only transaction anomaly** | A read-only transaction sees a state no serial order explains (possible under snapshot isolation) | Fekete et al., 2004 |

Concrete write skew: a hospital requires at least one doctor on call. Alice and Bob are both on call. Each transaction checks `count(on_call) >= 2`, sees 2, and sets themselves off call. They write **different rows**, so there is no write-write conflict; both commit; zero doctors on call. Snapshot isolation allows this because each saw a consistent snapshot in which the condition held.

### The standard isolation levels

| Level | Dirty read | Non-repeatable read | Phantom | Typical mechanism |
| --- | --- | --- | --- | --- |
| READ UNCOMMITTED | Possible | Possible | Possible | No read locks; may read uncommitted data |
| READ COMMITTED | No | Possible | Possible | Short read locks, or per-statement snapshot |
| REPEATABLE READ | No | No | Possible per standard (engines differ) | Long read locks on rows, or per-transaction snapshot |
| SERIALIZABLE | No | No | No | Range locks, or SSI |

The standard defines levels by which of three phenomena (dirty read, non-repeatable read, phantom) are allowed. Berenson et al. (1995, "A Critique of ANSI SQL Isolation Levels") showed this definition is ambiguous and omits lost update, write skew and snapshot isolation. Treat the table as a starting point, then read the engine's documentation.

```mermaid
flowchart TD
  A["READ UNCOMMITTED"] --> B["READ COMMITTED"]
  B --> C["Snapshot isolation / REPEATABLE READ in PostgreSQL"]
  C --> D["SERIALIZABLE"]
  B -. "prevents dirty reads" .-> A
  C -. "prevents lost update, read skew" .-> B
  D -. "prevents write skew, phantoms" .-> C
```

### Snapshot isolation vs serializable

**Snapshot isolation (SI)** gives each transaction a consistent snapshot taken at its start and aborts on write-write conflict (first-committer-wins). It prevents dirty reads, non-repeatable reads, read skew, lost update, and in practice phantoms for reads. It does not prevent write skew. Many engines label SI as REPEATABLE READ (PostgreSQL) or SNAPSHOT (SQL Server), which is why the name is misleading.

**Serializable snapshot isolation (SSI)**, introduced by Cahill, Rohm and Fekete (2008) and used by PostgreSQL since 9.1, keeps SI but tracks **read-write dependencies** between concurrent transactions. A **dangerous structure** is two consecutive rw-antidependency edges `T1 -rw-> T2 -rw-> T3` among concurrent transactions; if found, one transaction is aborted. SSI does not block on reads; it uses non-blocking **SIREAD locks** to remember what was read. It may abort transactions that were actually safe (false positives) and requires the application to retry on SQLSTATE `40001` (`serialization_failure`).

### Per-engine defaults and behaviour (as of December 2026, current major versions)

| Engine | Default | Notes |
| --- | --- | --- |
| PostgreSQL 15 to 18 | READ COMMITTED | READ UNCOMMITTED behaves as READ COMMITTED; REPEATABLE READ is snapshot isolation (no phantoms); SERIALIZABLE is SSI |
| MySQL 8.4 InnoDB / MariaDB | REPEATABLE READ | Consistent reads use one snapshot; locking reads and writes see latest data and use next-key (gap) locks; SERIALIZABLE turns plain SELECT into `LOCK IN SHARE MODE` when autocommit is off |
| Oracle Database | READ COMMITTED | Offers SERIALIZABLE, which is actually snapshot isolation, and READ ONLY; no real READ UNCOMMITTED or REPEATABLE READ |
| SQL Server | READ COMMITTED (locking) | `READ_COMMITTED_SNAPSHOT` makes RC use row versions (default in Azure SQL Database); `SNAPSHOT` is optional SI; SERIALIZABLE uses range locks |
| SQLite | SERIALIZABLE | One writer at a time; `READ UNCOMMITTED` only in shared-cache mode |
| CockroachDB | SERIALIZABLE | READ COMMITTED available in newer versions; check the docs for your release |
| Google Spanner | External consistency (strict serializable) | Uses TrueTime |

### Lost update prevention toolbox

A lost update is the most common real-world bug. Options, in order of preference:

1. **Atomic update in SQL**: `UPDATE inventory SET qty = qty - 1 WHERE id = 5 AND qty > 0;` The database does read-modify-write under one row lock.
2. **Pessimistic lock**: `SELECT ... FOR UPDATE` locks the row; other writers (and other `FOR UPDATE` readers) wait until commit.
3. **Optimistic version check**: `UPDATE ... WHERE id = ? AND version = ?`, retry if 0 rows.
4. **REPEATABLE READ / SNAPSHOT / SERIALIZABLE**: engines using first-updater-wins abort the second writer (PostgreSQL: `could not serialize access due to concurrent update`). InnoDB REPEATABLE READ does **not** detect lost updates for plain read-then-write sequences; it silently lets the second update overwrite.
5. **Compare-and-set** in the application layer for external stores.

### Explicit locking clauses

| Clause | Effect |
| --- | --- |
| `SELECT ... FOR UPDATE` | Exclusive row lock; blocks other `FOR UPDATE`, updates, deletes |
| `FOR NO KEY UPDATE` (PostgreSQL) | Weaker; allows other transactions to take `FOR KEY SHARE`, so foreign-key inserts are not blocked |
| `FOR SHARE` / `LOCK IN SHARE MODE` (MySQL 5.7) | Shared row lock; blocks writers, allows other readers |
| `FOR KEY SHARE` (PostgreSQL) | Weakest; only blocks changes to the key |
| `NOWAIT` | Error immediately if the row is locked |
| `SKIP LOCKED` | Skip locked rows; ideal for job queues |
| `LOCK TABLE` | Table-level lock in a chosen mode |

### Preventing write skew

- Use SERIALIZABLE and retry on failure.
- **Materialize the conflict**: lock a shared row (for example the "ward" row) with `FOR UPDATE` so both transactions collide.
- Enforce the invariant in the database: a unique index, an exclusion constraint, or a trigger that locks.
- Use an atomic guarded update: `UPDATE doctors SET on_call = false WHERE id = 1 AND (SELECT count(*) FROM doctors WHERE on_call) > 1;` is not safe under SI either, so combine with a lock row.

## Example

### Demonstrating write skew in PostgreSQL

```sql
CREATE TABLE doctors (name text PRIMARY KEY, on_call boolean NOT NULL);
INSERT INTO doctors VALUES ('alice', true), ('bob', true);

-- Session A                                    -- Session B
BEGIN ISOLATION LEVEL REPEATABLE READ;          BEGIN ISOLATION LEVEL REPEATABLE READ;
SELECT count(*) FROM doctors WHERE on_call;     SELECT count(*) FROM doctors WHERE on_call;
-- 2                                            -- 2
UPDATE doctors SET on_call=false WHERE name='alice';
                                                UPDATE doctors SET on_call=false WHERE name='bob';
COMMIT;                                         COMMIT;
SELECT count(*) FROM doctors WHERE on_call;     -- 0, invariant broken
```

Repeat with `ISOLATION LEVEL SERIALIZABLE` on both: the second `COMMIT` fails with `ERROR: could not serialize access due to read/write dependencies among transactions` (SQLSTATE 40001). The application must retry.

### Retrying serialization failures (Python, psycopg 3)

```python
import psycopg, time
from psycopg import errors

def transfer(conn_str, src, dst, amount, retries=5):
    for attempt in range(retries):
        try:
            with psycopg.connect(conn_str) as conn:       # conn_str from an env var, not hard-coded
                conn.isolation_level = psycopg.IsolationLevel.SERIALIZABLE
                with conn.transaction():
                    conn.execute("UPDATE acct SET bal = bal - %s WHERE id = %s", (amount, src))
                    conn.execute("UPDATE acct SET bal = bal + %s WHERE id = %s", (amount, dst))
            return
        except errors.SerializationFailure:                # SQLSTATE 40001
            time.sleep(0.05 * 2 ** attempt)                # exponential backoff, then retry whole txn
    raise RuntimeError("gave up after retries")
```

### Job queue with SKIP LOCKED

```sql
BEGIN;
SELECT id, payload FROM jobs
WHERE status = 'pending'
ORDER BY id
LIMIT 1
FOR UPDATE SKIP LOCKED;     -- each worker grabs a different unlocked row
-- process, then:
UPDATE jobs SET status = 'done' WHERE id = :id;
COMMIT;
```

## Comparison across levels and anomalies

| Anomaly | RU | RC | RR (lock-based) | Snapshot isolation | SERIALIZABLE |
| --- | --- | --- | --- | --- | --- |
| Dirty write | No | No | No | No | No |
| Dirty read | Yes | No | No | No | No |
| Non-repeatable read | Yes | Yes | No | No | No |
| Lost update | Yes | Yes | No | No | No |
| Read skew | Yes | Yes | No | No | No |
| Phantom | Yes | Yes | Yes | Mostly no | No |
| Write skew | Yes | Yes | Yes | Yes | No |

("Yes" means the anomaly can occur.) InnoDB RR differs: plain reads use a snapshot but locking reads and updates see the latest committed data, so lost updates are possible.

## Pitfalls

- Believing "REPEATABLE READ" means the same thing everywhere. In PostgreSQL it is snapshot isolation (aborts on concurrent update); in InnoDB it uses snapshot reads plus gap locks and does not abort lost updates; in the standard it still allows phantoms.
- Using READ COMMITTED and a read-modify-write in application code, such as `SELECT balance` then `UPDATE balance = :new`. Use an atomic UPDATE or `FOR UPDATE`.
- Not retrying after `40001` or MySQL error 1213 (deadlock) and 1205 (lock wait timeout). SERIALIZABLE without a retry loop is a bug.
- Mixing isolation levels: if some transactions run at READ COMMITTED, the guarantees of SERIALIZABLE ones can be undermined, since PostgreSQL's SSI only tracks serializable transactions.
- Thinking `SELECT ... FOR UPDATE` locks a not-yet-existing row. It locks only existing rows (plus gaps in InnoDB RR); use unique constraints or serializable for "insert if absent."
- Assuming read-only transactions are always safe. Under SI they can observe states no serial order explains; PostgreSQL offers `SET TRANSACTION READ ONLY DEFERRABLE` to get a safe snapshot.
- Long SERIALIZABLE transactions in PostgreSQL use lots of predicate lock memory and increase false positives. Keep them short.

> **Note:** For interviews, answer "which isolation level should I use?" with a rule: READ COMMITTED plus atomic updates or explicit locks for most OLTP; SERIALIZABLE plus retry when invariants span multiple rows; avoid READ UNCOMMITTED almost always.

## Revision questions

<details>
<summary>Name the three standard read phenomena and the isolation level that first prevents each.</summary>

Dirty read is prevented from READ COMMITTED; non-repeatable read from REPEATABLE READ; phantom read only at SERIALIZABLE (per the standard). Real engines vary: PostgreSQL REPEATABLE READ already prevents phantoms.

</details>

<details>
<summary>What is write skew and why does snapshot isolation not prevent it?</summary>

Two concurrent transactions read an overlapping set, each updates a different row, and together they violate an invariant (such as one doctor on call). SI only detects write-write conflicts on the same row, and here the write sets are disjoint. Fix with SERIALIZABLE, a lock on a shared row, or a database constraint.

</details>

<details>
<summary>How do you prevent a lost update?</summary>

Use an atomic `UPDATE ... SET x = x + 1`, `SELECT ... FOR UPDATE`, an optimistic version column, or a snapshot-based level that aborts the second writer (PostgreSQL REPEATABLE READ). Note InnoDB REPEATABLE READ does not abort it automatically.

</details>

<details>
<summary>What are the default isolation levels of PostgreSQL, MySQL InnoDB, Oracle and SQL Server?</summary>

PostgreSQL READ COMMITTED; MySQL InnoDB REPEATABLE READ; Oracle READ COMMITTED; SQL Server READ COMMITTED (locking unless READ_COMMITTED_SNAPSHOT is on, which Azure SQL Database enables by default).

</details>

<details>
<summary>How does PostgreSQL implement SERIALIZABLE without blocking readers?</summary>

With serializable snapshot isolation: snapshot reads plus SIREAD predicate locks that record what each transaction read. It detects dangerous structures of two consecutive rw-dependencies among concurrent transactions and aborts one with SQLSTATE 40001, which the application retries.

</details>

<details>
<summary>What do SKIP LOCKED and NOWAIT do?</summary>

NOWAIT raises an error if the row is locked instead of waiting. SKIP LOCKED silently skips locked rows, letting multiple workers pull distinct jobs from one table without contention.

</details>

## Related

- [[concurrency-control]] for the locking and MVCC mechanisms behind these levels
- [[acid-and-transactions]] for the isolation property and serializability theory
- [[deadlocks-in-databases]] for lock-wait cycles caused by explicit locking
- [[backend/transactions-isolation]] for the application-developer view and patterns
- [[distributed-databases]] for strict serializability and consistency across nodes
- [[backend/distributed-systems-cap]] for how consistency models relate to availability
