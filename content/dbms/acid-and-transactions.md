---
title: "ACID and transactions"
summary: "What a transaction is, what atomicity, consistency, isolation and durability concretely guarantee, transaction states, schedules, and how conflict and view serializability are tested with precedence graphs."
parent: null
order: 60
level: intermediate
tags: [dbms, transactions, acid, serializability]
updated: 2026-12-08
sources:
  - https://www.postgresql.org/docs/current/tutorial-transactions.html
  - https://www.postgresql.org/docs/current/transaction-iso.html
  - https://dev.mysql.com/doc/refman/8.4/en/innodb-transaction-model.html
  - https://www.sqlite.org/atomiccommit.html
  - https://dl.acm.org/doi/10.1145/289.291
---

## TL;DR

A **transaction** is a group of reads and writes that the database treats as one logical unit of work. **ACID** names its four guarantees: **Atomicity** (all or nothing), **Consistency** (constraints hold before and after), **Isolation** (concurrent transactions do not see each other's half-finished work) and **Durability** (committed data survives crashes). Isolation is defined formally by **serializability**: a concurrent **schedule** must be equivalent to some serial order, which you test with a precedence graph.

## Core idea

[[backend/transactions-isolation]] covers how to use transactions from application code. This page explains what the guarantees mean inside the engine and the theory used to reason about concurrent execution.

### What is a transaction

A transaction wraps several operations so that they succeed or fail together. The classic example is a bank transfer:

```sql
BEGIN;
UPDATE accounts SET balance = balance - 100 WHERE id = 1;
UPDATE accounts SET balance = balance + 100 WHERE id = 2;
COMMIT;
```

If the server crashes between the two updates, you must not end up with money destroyed. The transaction manager and the recovery manager (see [[recovery-and-wal]]) ensure that.

Programs talk to the engine with a small set of **transaction control** statements: `BEGIN` (or `START TRANSACTION`), `COMMIT`, `ROLLBACK`, and `SAVEPOINT` / `ROLLBACK TO SAVEPOINT` for partial rollback. Many drivers run in **autocommit** mode, where every single statement is its own transaction.

### The four ACID properties

#### Atomicity

Either every operation of the transaction takes effect or none does. If any step fails, or the client calls `ROLLBACK`, or the server crashes before commit, the database returns to the state before the transaction started.

How engines implement it: **undo information** (old values) written to a log or kept as old row versions, so uncommitted changes can be reversed.

#### Consistency

A transaction moves the database from one **valid** state to another valid state. "Valid" means all declared rules hold: primary keys, foreign keys, `CHECK` constraints, triggers, and application invariants such as "total balance is conserved".

Be precise in interviews: the database enforces the constraints you declare, but **application-level invariants** (sum of balances stays constant) are only preserved if your transaction code is correct. In the original ACID paper by Haerder and Reuter, consistency is a property the application and the other three together provide. For this reason many authors call the C in ACID the odd one out.

#### Isolation

Concurrent transactions should behave as if they ran one at a time. Perfect isolation (**serializable**) costs performance, so SQL defines weaker **isolation levels** that allow certain anomalies. Those levels, the anomalies they allow, and per-engine defaults are in [[isolation-anomalies]]. The mechanisms (locking, MVCC) are in [[concurrency-control]].

#### Durability

Once the engine reports `COMMIT` succeeded, the changes survive power loss and crashes. Implemented by writing the **commit record** to a persistent log (the **write-ahead log**) and flushing it to stable storage (`fsync`) before acknowledging the commit. Data pages themselves can be written to disk later. Details in [[recovery-and-wal]].

| Property | Question it answers | Main mechanism |
| --- | --- | --- |
| Atomicity | What if I fail halfway? | Undo logging, rollback |
| Consistency | Are the rules still true? | Constraints, triggers, correct app logic |
| Isolation | What do concurrent users see? | Locks, MVCC, timestamps |
| Durability | What if the machine dies after commit? | WAL, fsync, replication |

### Transaction states

A transaction moves through a small state machine:

```mermaid
stateDiagram-v2
  [*] --> Active
  Active --> PartiallyCommitted: last statement executed
  PartiallyCommitted --> Committed: log flushed to disk
  PartiallyCommitted --> Failed: write failure
  Active --> Failed: error or abort
  Failed --> Aborted: rollback completed
  Committed --> [*]
  Aborted --> [*]
```

- **Active**: executing reads and writes.
- **Partially committed**: the final statement ran, but the results are not yet safely stored.
- **Committed**: durable; cannot be undone by the system (only compensated by a new transaction).
- **Failed**: normal execution cannot proceed.
- **Aborted**: rolled back; the system may restart the transaction or kill it.

### Schedules

When several transactions run at once, the database interleaves their operations. The ordered list of operations of all transactions is a **schedule** (or history).

Notation: `R1(A)` means transaction T1 reads item A; `W2(B)` means T2 writes B; `C1` is T1's commit.

- **Serial schedule**: transactions run one after another, never interleaved. Always correct, but slow.
- **Non-serial (concurrent) schedule**: operations interleave. Faster; may or may not be correct.
- **Serializable schedule**: a non-serial schedule whose effect equals some serial schedule.

Other schedule properties relevant to recovery:

- **Recoverable**: a transaction commits only after every transaction whose writes it read has committed. Otherwise a crash could leave a commit depending on rolled-back data.
- **Cascadeless (ACA)**: transactions read only committed data, so aborting one never forces others to abort.
- **Strict**: no transaction reads or overwrites a value written by an uncommitted transaction. Easy to undo with before-images.

Strict implies cascadeless implies recoverable. Strict two-phase locking (see [[concurrency-control]]) produces strict, serializable schedules.

### Conflicts and conflict serializability

Two operations **conflict** when all three hold: they belong to different transactions, they touch the same data item, and at least one is a write. So the conflicting pairs are read-write, write-read and write-write; read-read never conflicts.

If two adjacent operations do not conflict, swapping them does not change the result. Two schedules are **conflict equivalent** if one can be turned into the other by swapping adjacent non-conflicting operations. A schedule is **conflict serializable** if it is conflict equivalent to some serial schedule.

**The precedence graph test** (serialization graph):

1. Make one node per committed transaction.
2. Add an edge `Ti -> Tj` if an operation of `Ti` conflicts with a later operation of `Tj`.
3. The schedule is conflict serializable if and only if the graph has **no cycle**.
4. If acyclic, a topological order of the graph gives an equivalent serial schedule.

### View serializability

**View equivalence** is a weaker, broader notion. Two schedules are view equivalent if:

1. Each transaction reads the **initial value** of an item in both or neither schedule.
2. Each read reads from the **same writer** in both schedules.
3. The **final write** on each item is by the same transaction.

A schedule is **view serializable** if it is view equivalent to a serial schedule.

- Every conflict-serializable schedule is view serializable, but not the other way around. The difference comes from **blind writes** (writes without a prior read): `R1(A) W2(A) W1(A) W3(A)` is view serializable but not conflict serializable.
- Testing view serializability is **NP-complete**, so real systems enforce the stronger, cheaply testable conflict serializability (or an even stronger protocol like strict 2PL).

| | Conflict serializability | View serializability |
| --- | --- | --- |
| Test | Precedence graph cycle check, polynomial time | NP-complete |
| Scope | Subset | Superset |
| Used in practice | Yes (implied by 2PL, timestamps, SSI) | No, theory only |
| Differ because of | | Blind writes |

### Beyond ACID on one machine

- **Savepoints** give partial rollback inside a transaction; **nested** transactions are rare.
- **Distributed transactions** across nodes require an **atomic commit** protocol such as two-phase commit (see [[distributed-databases]]).
- **BASE** (basically available, soft state, eventually consistent) is the informal opposite pitched by some NoSQL systems; many of those now offer transactions too.
- ACID's "consistency" is not the same as the C in CAP or "strong consistency" of replicated systems; see [[system-design/consistency-models]].

## Explained simply

Think of an ATM withdrawal. You want it all-or-nothing (atomic): either the cash comes out and your balance drops, or neither happens. You want rules respected (consistent): the balance never goes negative if the bank forbids it. If two people use a joint account at the same time, each should be handled as if the other were not there (isolated). When the screen says "done", a power cut must not undo it (durable).

Schedules are just the order in which the ATM operations of different people interleave. The precedence graph asks one question: "did person A strictly come before person B on some data item, and B before A on another?" If both directions exist, the interleaving cannot be explained by "one at a time", so it is not serializable.

## Example

### Atomicity and constraints in action (PostgreSQL)

```sql
CREATE TABLE accounts (
  id int PRIMARY KEY,
  balance numeric NOT NULL CHECK (balance >= 0)   -- consistency rule
);
INSERT INTO accounts VALUES (1, 100), (2, 50);

BEGIN;
UPDATE accounts SET balance = balance - 150 WHERE id = 1;
-- ERROR:  new row for relation "accounts" violates check constraint "accounts_balance_check"
ROLLBACK;     -- transaction was already aborted; ROLLBACK just ends it

SELECT * FROM accounts;
--  id | balance
-- ----+---------
--   1 |     100     <- nothing changed
--   2 |      50
```

In PostgreSQL, after an error inside a transaction block every later statement is rejected with "current transaction is aborted" until `ROLLBACK`.

### Savepoint for partial rollback

```sql
BEGIN;
INSERT INTO orders (id, customer_id) VALUES (10, 1);
SAVEPOINT before_items;
INSERT INTO order_items (order_id, sku) VALUES (10, 'bad-sku');   -- fails FK
ROLLBACK TO SAVEPOINT before_items;   -- undoes only the failed insert
INSERT INTO order_items (order_id, sku) VALUES (10, 'good-sku');
COMMIT;                               -- order 10 and its good item are committed
```

### Testing serializability with a precedence graph

Schedule S (T1, T2, T3 on items A and B):

```text
Time:  1      2      3      4      5      6
T1:   R(A)                  W(A)
T2:          R(A)    W(B)                 
T3:                               R(B)   W(A)

Conflicts, in time order:
  R1(A)@1  vs W1(A)@4 : same transaction, ignore
  R1(A)@1  vs W3(A)@6 : read-write      T1 -> T3
  R2(A)@2  vs W1(A)@4 : read-write      T2 -> T1
  R2(A)@2  vs W3(A)@6 : read-write      T2 -> T3
  W2(B)@3  vs R3(B)@5 : write-read      T2 -> T3
  W1(A)@4  vs W3(A)@6 : write-write     T1 -> T3

Edges: T2->T1, T1->T3, T2->T3   -> no cycle
Topological order: T2, T1, T3   -> conflict serializable, equivalent to serial T2;T1;T3
```

Now a non-serializable schedule, the classic **lost update**:

```text
T1: R(A)            W(A)
T2:        R(A) W(A)

Edges: R1(A) before W2(A): T1 -> T2.   R2(A) before W1(A): T2 -> T1.   cycle -> NOT serializable
```

### Python: cycle detection on a precedence graph

```python
def conflict_serializable(schedule):
    """schedule: list of (txn, op, item) with op in {'R','W'}. Returns (ok, order)."""
    edges = {}
    txns = {t for t, _, _ in schedule}
    for t in txns:
        edges[t] = set()
    for i, (ti, oi, xi) in enumerate(schedule):
        for tj, oj, xj in schedule[i + 1:]:
            if ti != tj and xi == xj and "W" in (oi, oj):
                edges[ti].add(tj)               # ti's op came first and conflicts

    # Kahn's algorithm: topological sort, fails on a cycle
    indeg = {t: 0 for t in txns}
    for t in edges:
        for u in edges[t]:
            indeg[u] += 1
    ready = [t for t in txns if indeg[t] == 0]
    order = []
    while ready:
        t = ready.pop()
        order.append(t)
        for u in edges[t]:
            indeg[u] -= 1
            if indeg[u] == 0:
                ready.append(u)
    return len(order) == len(txns), order

lost_update = [("T1","R","A"), ("T2","R","A"), ("T2","W","A"), ("T1","W","A")]
print(conflict_serializable(lost_update))   # (False, [])
```

Complexity: O(n^2) to build edges for n operations, plus O(V + E) for the topological sort.

```ts
type Op = { txn: string; op: "R" | "W"; item: string };

function conflictSerializable(s: Op[]): boolean {
  const edges = new Map<string, Set<string>>();
  s.forEach(({ txn }) => edges.set(txn, edges.get(txn) ?? new Set()));
  for (let i = 0; i < s.length; i++)
    for (let j = i + 1; j < s.length; j++) {
      const a = s[i], b = s[j];
      if (a.txn !== b.txn && a.item === b.item && (a.op === "W" || b.op === "W"))
        edges.get(a.txn)!.add(b.txn);
    }
  const indeg = new Map([...edges.keys()].map((t) => [t, 0]));
  edges.forEach((outs) => outs.forEach((u) => indeg.set(u, indeg.get(u)! + 1)));
  const ready = [...indeg].filter(([, d]) => d === 0).map(([t]) => t);
  let seen = 0;
  while (ready.length) {
    const t = ready.pop()!;
    seen++;
    edges.get(t)!.forEach((u) => {
      indeg.set(u, indeg.get(u)! - 1);
      if (indeg.get(u) === 0) ready.push(u);
    });
  }
  return seen === edges.size;    // all nodes sorted -> no cycle
}
```

## Pitfalls

- Assuming "ACID" means the same thing across engines. Isolation level, durability settings (for example async commit) and DDL transactionality vary; check the engine's docs.
- Believing the database guarantees business invariants. It enforces declared constraints; "total stock never negative across warehouses" needs a constraint, a lock or serializable isolation.
- Leaving autocommit on while expecting multi-statement atomicity. Each statement commits alone unless you open an explicit transaction.
- Long-running transactions. They hold locks or old row versions, block vacuum or purge, and increase deadlock and conflict rates. Keep them short; never wait for user input inside one.
- Confusing ACID consistency with CAP or replication consistency. They are different ideas with the same word.
- Mixing up conflict and view serializability. Engines implement conflict-based protocols; view serializability is NP-complete to test.
- Assuming DDL is transactional. PostgreSQL and SQLite allow rollback of most DDL; MySQL and Oracle implicitly commit around DDL.
- Retrying blindly after failure. A commit that timed out may have succeeded; make retried work idempotent.

> **Note:** Durability is a configuration, not a given. Settings such as PostgreSQL's `synchronous_commit = off`, MySQL's `innodb_flush_log_at_trx_commit` values other than 1, or disks that lie about `fsync` can lose the last moments of "committed" data in a crash.

## Revision questions

<details>
<summary>Explain ACID with a bank-transfer example.</summary>

Atomicity: debit and credit both apply or neither does. Consistency: constraints such as `balance >= 0` hold before and after, and total money is conserved if the code is right. Isolation: a concurrent report or transfer does not see the debit without the credit. Durability: after commit returns, the transfer survives a crash because the commit record was flushed to the write-ahead log.

</details>

<details>
<summary>What are the states of a transaction?</summary>

Active, partially committed, committed, failed and aborted. A transaction is active while executing, partially committed after its last statement, committed once its log records are safely stored, failed when it cannot proceed, and aborted after rollback restores the old state.

</details>

<details>
<summary>What is a conflict, and how do you test whether a schedule is conflict serializable?</summary>

Two operations conflict if they come from different transactions, access the same item, and at least one writes. Build a precedence graph with an edge Ti to Tj when an operation of Ti conflicts with a later one of Tj; the schedule is conflict serializable if and only if the graph is acyclic, and a topological order gives the equivalent serial order.

</details>

<details>
<summary>How do conflict serializability and view serializability differ, and why do databases use the former?</summary>

View serializability is more permissive (it accepts some schedules with blind writes that conflict serializability rejects) but testing it is NP-complete. Conflict serializability is checked in polynomial time and is enforced by practical protocols such as two-phase locking, timestamps and SSI.

</details>

<details>
<summary>What is the difference between recoverable, cascadeless and strict schedules?</summary>

Recoverable: a transaction commits only after those it read from have committed. Cascadeless: transactions read only committed values, so one abort never forces others to abort. Strict: nobody reads or overwrites uncommitted writes. Each is stricter than the last: strict implies cascadeless implies recoverable.

</details>

<details>
<summary>How does a database guarantee durability?</summary>

It appends the transaction's changes and a commit record to a write-ahead log and flushes that log to stable storage before returning from COMMIT. After a crash, recovery replays the log (redo) to restore committed changes and undoes uncommitted ones.

</details>

## Related

- [[backend/transactions-isolation]] for using transactions and isolation levels from application code
- [[concurrency-control]] for the locking and MVCC machinery that enforces isolation
- [[isolation-anomalies]] for the exact anomalies each isolation level permits
- [[deadlocks-in-databases]] for what happens when lock waits form a cycle
- [[recovery-and-wal]] for how atomicity and durability are implemented
- [[distributed-databases]] for atomic commit across several nodes
- [[system-design/distributed-transactions]] for sagas and 2PC at the architecture level
