---
title: "DBMS interview question bank"
summary: "A compact bank of frequently asked DBMS interview questions with crisp answers, grouped by topic: basics, keys, SQL, normalization, transactions, concurrency, indexing, recovery, query processing and distributed databases."
parent: null
order: 130
level: intermediate
tags: [dbms, interview, sql, transactions]
updated: 2026-12-09
sources:
  - https://www.postgresql.org/docs/current/transaction-iso.html
  - https://www.postgresql.org/docs/current/sql-select.html
  - https://dev.mysql.com/doc/refman/8.4/en/innodb-locking.html
  - https://use-the-index-luke.com/
  - https://dbmsbook.org/
---

## TL;DR

This page is a rapid-fire question bank: the questions DBMS interviewers keep asking, each with a short answer you can say out loud in under a minute, and a pointer to the topic that teaches the underlying idea. Read the answers, then close the page and say them without looking. Follow-up probes ("what happens if...") are where senior interviews are won, so each section ends with the usual follow-ups.

## Explained simply

### The problem, before any jargon

A DBMS interview is not a vocabulary test. The interviewer already knows the definitions. What they want to see is whether you can explain an idea clearly, give an example, and say what it costs. Many people know the material but answer badly: they recite a long glossary, or give a one-line definition and stop. Then the interviewer has to dig for every bit of understanding.

This page is a bank of common questions with short answers. The skill to learn alongside the facts is the shape of the answer.

### The picture to keep in your head

Think of every answer as three beats, like a short talk.

1. **Headline.** One sentence that is correct and complete enough to stand alone. If the interviewer interrupts after it, you have still said something useful.
2. **Example.** One small, concrete case. Examples prove you understand the idea rather than the wording.
3. **Trade-off.** What it costs or when it fails. This is what separates a junior answer from a senior one. Almost every database feature is a trade, so naming the price shows judgement.

After the three beats, expect a **follow-up**, usually "what happens if...". Follow-ups are where interviews are won. Each section of the bank lists the typical ones.

### Step by step: answering "What is an index?"

1. **Headline:** "An index is a sorted structure that lets the database find rows without scanning the whole table."
2. **Example:** "If a `users` table has a million rows and I filter on `email`, without an index the database reads every row. With a B+ tree index on `email` it follows a few pages (typically 3 to 4 page reads even for billions of rows) and lands on the row."
3. **Trade-off:** "Every insert, update or delete must also update the index, and the index takes space. So I index the columns that queries filter and join on, not everything."
4. **Expected follow-up: "Why would the database not use my index?"** Answer with a short list: a function on the column (`WHERE lower(email) = ...`), a leading wildcard (`LIKE '%x'`), a type mismatch, a predicate that returns most of the table, or stale statistics.
5. **Next follow-up: "In a composite index on (a, b, c), which queries can use it?"** The leftmost-prefix rule: queries on `a`, on `a, b`, or on `a, b, c`, but not on `b` alone.

Total time: under a minute. Each step answers a question the interviewer was about to ask.

### Reasoning questions: ACID with a bank transfer

Many answers become simple if you use one running example. Take a transfer of 100 from account A to account B.

- **Atomicity**: the debit and the credit both happen or neither does.
- **Consistency**: rules stay true before and after, for example a balance never goes negative.
- **Isolation**: another transfer running at the same time does not see the half-finished state.
- **Durability**: once the commit is acknowledged, a crash cannot undo it, because the log was flushed first.

Reusing the same example for isolation levels, locks and deadlocks makes your answers consistent and easy to follow.

### Trick questions to recognise

- **NULL.** `NULL = NULL` is unknown, not true, so use `IS NULL`. `NOT IN` with a null in the subquery returns no rows; use `NOT EXISTS`.
- **Ranking functions.** For salaries 100, 100, 90: `ROW_NUMBER` gives 1, 2, 3, `RANK` gives 1, 1, 3, `DENSE_RANK` gives 1, 1, 2.
- **Write skew.** Two doctors each check "at least one other is on call", each go off call, and both commit. Under snapshot isolation neither write conflicts with the other, so you need `SERIALIZABLE`, `SELECT ... FOR UPDATE` or a constraint.
- **3NF versus BCNF.** BCNF is stricter: every determinant must be a candidate key. Decomposing to BCNF may lose some dependencies.

### How to practise

- Cover the answer, say it aloud, then compare. Reading silently gives a false sense of knowing.
- For each answer, invent your own example instead of memorising the one on the page.
- For each answer, finish the sentence "the cost of this is...".
- Practise the follow-up chain: index, then composite index, then covering index, then why too many indexes hurt.

### How to spot what the interviewer wants

- "What is X?" wants the headline and one example.
- "When would you use X?" wants the trade-off.
- "What happens if..." wants you to trace a scenario step by step, like the write-skew case above.
- "How would you fix..." wants a ranked list of options with their costs, not one magic answer.
- If you do not know, say what you do know, then reason from first principles. That is better than guessing.

## Core idea

How to use this bank: each answer is deliberately short (the "headline"). In an interview give the headline first, then one example, then the trade-off. Links go to the full explanation.

### 1. Fundamentals

**What is a DBMS and why not use files?**
Software that stores data and provides a query language, integrity constraints, concurrency control, transactions, crash recovery, security and data independence. Files give you none of these: you hand-write locking, consistency and recovery. See [[dbms-introduction]].

**What is data independence?**
Physical independence: changing storage layout or indexes does not change applications. Logical independence: changing the logical schema (adding a column, splitting a table) does not break existing views and queries. It comes from the three-schema architecture (external, conceptual, internal).

**DBMS vs RDBMS?**
An RDBMS is a DBMS based on the relational model: data in tables (relations) with rows (tuples) and columns (attributes), keys and SQL. Other DBMS types: hierarchical, network, document, key-value, graph.

**DDL, DML, DCL, TCL?**
DDL defines structure (`CREATE`, `ALTER`, `DROP`, `TRUNCATE`); DML manipulates data (`SELECT`, `INSERT`, `UPDATE`, `DELETE`); DCL controls access (`GRANT`, `REVOKE`); TCL controls transactions (`COMMIT`, `ROLLBACK`, `SAVEPOINT`). Some authors place `SELECT` in its own DQL category.

**DELETE vs TRUNCATE vs DROP?**
`DELETE` removes rows (optionally filtered), is logged per row, fires triggers and can be rolled back. `TRUNCATE` removes all rows quickly by deallocating pages, no row-level triggers, resets identity in many engines (transactional in PostgreSQL, implicit commit in MySQL and Oracle). `DROP` removes the whole table definition and data.

### 2. Keys, constraints and the relational model

**Super key, candidate key, primary key, alternate key, foreign key?**
A super key is any set of attributes that uniquely identifies a row. A candidate key is a minimal super key (no attribute can be removed). The primary key is the chosen candidate key (unique, not null); the others are alternate keys. A foreign key references a candidate key (usually the primary key) of another table, enforcing referential integrity. See [[keys-and-constraints]].

**Primary key vs unique key?**
A table has one primary key, never null; it can have many unique constraints, and most engines allow nulls in them (SQL Server allows one null, PostgreSQL and MySQL allow several). Both create an index.

**Natural vs surrogate keys?**
Natural keys come from the data (email, ISBN) and can change or be non-unique in practice; surrogate keys are system-generated (sequence, UUID) with no business meaning and are stable. Common practice: surrogate primary key plus a unique constraint on the natural key.

**What are referential actions?**
What happens to children when a parent row is deleted or updated: `CASCADE`, `SET NULL`, `SET DEFAULT`, `RESTRICT` and `NO ACTION` (checked at end of statement, deferrable in PostgreSQL).

**NULL pitfalls?**
`NULL` means unknown; `NULL = NULL` is unknown (not true), so use `IS NULL`. Aggregates ignore nulls (except `COUNT(*)`); `NOT IN` with a null in the subquery returns no rows, so prefer `NOT EXISTS`. Three-valued logic: true, false, unknown.

### 3. SQL

**Types of joins?**
Inner, left, right, full outer, cross, natural, self, plus semi and anti (via `EXISTS`/`NOT EXISTS`). See [[sql-joins]].

**WHERE vs HAVING?**
`WHERE` filters rows before grouping and cannot use aggregates; `HAVING` filters groups after aggregation. Logical evaluation order: `FROM`, `WHERE`, `GROUP BY`, `HAVING`, `SELECT`, `DISTINCT`, `ORDER BY`, `LIMIT`.

**UNION vs UNION ALL?**
`UNION` removes duplicates (a sort or hash), `UNION ALL` keeps them and is faster. Use `UNION ALL` unless you need deduplication.

**IN vs EXISTS vs JOIN?**
Semantically similar for membership tests; modern optimisers often turn `IN` and `EXISTS` into semi-joins. `EXISTS` is safest with nulls and stops at the first match; `JOIN` can multiply rows if the right side has duplicates.

**Second highest salary?**
Portable: `SELECT MAX(salary) FROM emp WHERE salary < (SELECT MAX(salary) FROM emp);`. Window version handles ties and the Nth case: `SELECT DISTINCT salary FROM (SELECT salary, DENSE_RANK() OVER (ORDER BY salary DESC) r FROM emp) t WHERE r = 2;`. See [[advanced-sql]].

**ROW_NUMBER vs RANK vs DENSE_RANK?**
For salaries 100, 100, 90: `ROW_NUMBER` gives 1, 2, 3 (arbitrary tie order); `RANK` gives 1, 1, 3 (gaps); `DENSE_RANK` gives 1, 1, 2 (no gaps).

**Delete duplicate rows?**
Keep the row with the smallest id per group: `DELETE FROM t WHERE id NOT IN (SELECT MIN(id) FROM t GROUP BY a, b);` (MySQL needs a derived table wrapper), or `ROW_NUMBER() OVER (PARTITION BY a, b ORDER BY id)` and delete where rank above 1.

**View vs materialised view?**
A view is a stored query, evaluated at use. A materialised view stores the result and must be refreshed (`REFRESH MATERIALIZED VIEW`); faster reads, stale data. See [[views-procedures-triggers]].

**Stored procedure vs function vs trigger?**
Procedures are called explicitly, may perform transactions and return multiple results; functions return a value and are usable in expressions; triggers fire automatically on `INSERT`, `UPDATE` or `DELETE` events (before or after, row or statement level).

### 4. ER modelling and normalisation

**Cardinalities and how to map them to tables?**
One-to-one (foreign key with unique constraint, or merge), one-to-many (foreign key on the many side), many-to-many (junction table with two foreign keys, composite primary key). Weak entities get the owner's key plus a partial key. See [[er-modeling]].

**What is normalisation? List the normal forms.**
Organising tables to remove redundancy and update anomalies using functional dependencies. 1NF: atomic values, no repeating groups. 2NF: 1NF and no partial dependency of non-key attributes on part of a composite key. 3NF: 2NF and no transitive dependency (non-key determining non-key). BCNF: every determinant is a candidate key. 4NF removes multi-valued dependencies; 5NF join dependencies. See [[functional-dependencies]].

**3NF vs BCNF?**
3NF allows a dependency `X -> A` if `A` is a prime attribute (part of some candidate key); BCNF does not. BCNF decomposition is always lossless but may not preserve all dependencies; 3NF synthesis always preserves dependencies and is lossless.

**Insertion, update and deletion anomalies?**
Redundancy-caused problems: you cannot insert a fact without unrelated data, you must update many copies to change one fact, and deleting one fact deletes another.

**When would you denormalise?**
For read-heavy paths where joins dominate cost, accepting redundancy and the burden of keeping copies in sync (triggers, application logic, materialised views). See [[denormalization]].

### 5. Transactions and concurrency

**Explain ACID with examples.**
Atomicity: a bank transfer debits and credits fully or not at all. Consistency: constraints hold before and after (balance never negative). Isolation: concurrent transfers do not see each other's partial states. Durability: once committed, survives crashes (WAL flushed). See [[acid-and-transactions]].

**Isolation levels and anomalies they prevent?**

| Level | Dirty read | Non-repeatable read | Phantom |
| --- | --- | --- | --- |
| Read uncommitted | possible | possible | possible |
| Read committed | no | possible | possible |
| Repeatable read | no | no | possible in the standard (PostgreSQL and MySQL InnoDB largely prevent it) |
| Serializable | no | no | no |

Snapshot isolation (PostgreSQL "repeatable read") still allows **write skew**. See [[isolation-anomalies]].

**Dirty read, non-repeatable read, phantom read, lost update, write skew?**
Dirty: read uncommitted data. Non-repeatable: same row read twice returns different values. Phantom: same predicate query returns different row sets. Lost update: two read-modify-write cycles overwrite each other. Write skew: two transactions read overlapping data and write disjoint rows, breaking an invariant (two doctors both going off call).

**Pessimistic vs optimistic concurrency control?**
Pessimistic: lock before access (2PL), good under high contention. Optimistic: work freely, validate at commit (version column check, `UPDATE ... WHERE version = ?`), good under low contention. MVCC: readers see snapshots and do not block writers. See [[concurrency-control]].

**What is two-phase locking? Strict 2PL?**
A transaction acquires locks in a growing phase and releases in a shrinking phase, never acquiring after releasing; this guarantees conflict serializability. Strict 2PL holds exclusive locks until commit or abort, preventing cascading aborts and giving recoverable schedules.

**Conflict serializability vs view serializability? How do you test it?**
A schedule is conflict serializable if it can be reordered to a serial schedule by swapping non-conflicting operations; test by building a precedence graph (edge Ti to Tj if Ti has a conflicting operation before Tj) and checking for cycles. View serializability is broader and NP-complete to test.

**What is a deadlock and how do databases handle it?**
Transactions waiting in a cycle for each other's locks. Handling: prevention (wait-die, wound-wait using timestamps), detection (wait-for graph cycle, pick a victim and abort) and timeouts. Application tips: access rows in a consistent order, keep transactions short, retry on deadlock errors. See [[deadlocks-in-databases]].

**What is MVCC?**
Multi-version concurrency control keeps several versions of each row with transaction ids or timestamps; each transaction reads the version visible to its snapshot, so reads never block writes. PostgreSQL stores versions in the heap and vacuums old ones; InnoDB keeps old versions in undo logs.

**Shared vs exclusive locks; intention locks?**
Shared (S) allows concurrent reads; exclusive (X) is for writes and conflicts with everything. Intention locks (IS, IX, SIX) at table level announce intent to lock rows below, enabling multi-granularity locking without scanning every row lock.

### 6. Indexing and storage

**How does a B+ tree index work and why is it used?**
Balanced, high-fan-out tree with data entries in linked leaves: logarithmic lookups (3 to 4 page reads for billions of rows) and efficient range scans. See [[indexing-structures]].

**Clustered vs non-clustered?**
Clustered: table rows are stored in index order (one per table; InnoDB primary key). Non-clustered: separate structure with pointers; many allowed.

**Composite index column order?**
Leftmost-prefix rule: `(a, b, c)` helps `a`, `a,b`, `a,b,c`; equality columns first, then range or sort column.

**When does an index not get used?**
Function on the column, leading wildcard `LIKE '%x'`, type mismatch, low selectivity, tiny table, stale statistics, `OR` across different columns.

**Why can too many indexes hurt?**
Every write must update every index (write amplification), storage and cache cost, planner choice complexity.

**Hash index vs B+ tree?**
Hash: O(1) equality only. B+ tree: equality, range, ordering and prefix.

**B+ tree vs LSM tree?**
B+ tree updates in place: predictable reads, random writes. LSM buffers writes in memory and merges sorted files: very fast writes, read and write amplification trade-offs via compaction. See [[lsm-trees]].

**What is a page, and what is the buffer pool?**
A page (4 to 16 KB) is the unit of disk I/O; the buffer pool caches pages in memory with a replacement policy such as LRU or clock. See [[storage-and-pages]].

### 7. Recovery

**What is write-ahead logging?**
Log records describing a change must reach durable storage before the changed data page does (undo information) and before commit is acknowledged (redo information). It lets the database use a fast no-force, steal buffer policy while staying durable. See [[recovery-and-wal]].

**Explain ARIES.**
Three passes after a crash: analysis (find dirty pages and active transactions from the last checkpoint), redo (repeat history to restore the crash-time state), undo (roll back transactions that were active, writing compensation log records). Uses log sequence numbers (LSNs) on pages.

**What is a checkpoint?**
A point where dirty pages and log state are recorded so recovery can start from there instead of from the beginning of the log.

**Steal/no-steal and force/no-force?**
Steal: dirty pages of uncommitted transactions may be flushed (needs undo). No-force: committed pages need not be flushed at commit (needs redo). Steal plus no-force is the usual high-performance choice, requiring both undo and redo logging.

### 8. Query processing

**How does the optimiser choose a plan?**
It enumerates plans (access paths, join orders, algorithms), estimates cost from statistics and picks the cheapest. See [[query-processing]].

**Nested loop vs hash vs merge join?**
Nested loop: small outer with indexed inner, or non-equi joins. Hash: large equi-joins, build on the smaller side. Merge: sorted inputs or sorted output needed.

**How do you read an `EXPLAIN`?**
Bottom-up; compare estimated and actual rows, check scan types, join types, sorts or hashes spilling to disk, and rows removed by filters.

**Why might the planner pick a full scan despite an index?**
The predicate returns a large fraction of rows, the table is small, statistics suggest so, or the index is not usable (function, type mismatch).

### 9. Distributed and modern databases

**CAP theorem?**
During a network partition a system must choose consistency or availability. See [[distributed-databases]].

**SQL vs NoSQL?**
SQL: fixed schema, joins, ACID, vertical scaling traditionally. NoSQL families (key-value, document, wide-column, graph) trade some relational features for flexibility and horizontal scale; many now offer transactions.

**Sharding vs replication vs partitioning?**
Partitioning splits a table into parts (possibly in one server). Sharding spreads partitions across servers for scale. Replication copies data for availability and read scaling.

**2PC and its problem?**
Prepare then commit across participants; it blocks if the coordinator fails after votes. Consensus-based systems make the coordinator fault tolerant.

**OLTP vs OLAP?**
Many small transactions on normalised row stores versus large analytical scans on columnar star schemas. See [[oltp-olap]].

## Example

### Worked problem 1: write skew and the fix

Two on-call doctors, rule: at least one must stay on call. Each runs this under snapshot isolation:

```sql
BEGIN;
SELECT count(*) FROM oncall WHERE on_duty;           -- both see 2
UPDATE oncall SET on_duty = false WHERE doctor = :me; -- different rows, no write-write conflict
COMMIT;                                               -- both commit: 0 doctors on call
```

Fixes: use `SERIALIZABLE` (PostgreSQL's SSI aborts one with a serialization failure, so the app retries); or lock the set with `SELECT ... FOR UPDATE` on all on-duty rows; or enforce with a constraint or a single row holding the counter.

### Worked problem 2: top N per group in SQL

```sql
-- Top 2 highest-paid employees per department
SELECT dept_id, name, salary
FROM (
  SELECT dept_id, name, salary,
         DENSE_RANK() OVER (PARTITION BY dept_id ORDER BY salary DESC) AS rnk
  FROM employees
) t
WHERE rnk <= 2;
```

Cost: one sort per partition, O(n log n); with an index on `(dept_id, salary DESC)` the sort can be avoided.

### Worked problem 3: serializability check

Schedule: `R1(A) W1(A) R2(A) W2(A) R1(B) W1(B) R2(B) W2(B)`. Conflicts on `A`: T1 before T2 gives edge T1 to T2. Conflicts on `B`: T1 before T2 again gives T1 to T2. The precedence graph is acyclic, so the schedule is conflict serializable and equivalent to the serial order T1 then T2. If `R2(B) W2(B)` came before `R1(B)`, we would also have an edge T2 to T1: a cycle, not serializable.

## Pitfalls

- **Memorising definitions without examples**: you will freeze on "give an example of a transitive dependency". Keep one concrete schema in mind (employees, departments, orders).
- **Confusing isolation anomalies with levels**: say which anomaly, then which level prevents it, and note that engines differ (PostgreSQL has no real read uncommitted; InnoDB default is repeatable read, PostgreSQL's is read committed).
- **Claiming indexes always help**: mention selectivity and write cost.
- **Saying "NoSQL means no transactions" or "SQL cannot scale"**: both outdated; many NoSQL stores offer transactions, and distributed SQL scales horizontally.
- **Forgetting NULL semantics** in SQL questions (`NOT IN`, `COUNT(col)`, comparisons).
- **Treating normal forms as absolute**: they are tools; justify denormalisation with measured read patterns.
- **Skipping complexity and failure cases**: for any algorithm or protocol state cost and what happens on crash or failure.
- **Conflating partitioning, sharding and replication**.

> **Note:** For every answer, be ready for the follow-up "what are the trade-offs" and "how would that change in a distributed setting". These two questions separate junior from senior answers.

## Revision questions

<details>
<summary>What is the difference between a candidate key, a super key and a primary key?</summary>

A super key is any attribute set that uniquely identifies rows. A candidate key is a super key with no removable attribute (minimal). The primary key is the candidate key chosen as the row identifier; it must be unique and not null.

</details>

<details>
<summary>Name the four isolation levels and the anomaly each one additionally prevents.</summary>

Read uncommitted prevents none. Read committed prevents dirty reads. Repeatable read also prevents non-repeatable reads. Serializable also prevents phantoms and gives results equivalent to a serial execution. Snapshot isolation sits between repeatable read and serializable and still allows write skew.

</details>

<details>
<summary>A query is slow in production. How do you diagnose it step by step?</summary>

Reproduce with realistic parameters, run `EXPLAIN (ANALYZE, BUFFERS)`, compare estimated and actual rows, look for sequential scans on selective filters, spilling sorts or hashes and bad join orders. Fix statistics (`ANALYZE`), add or adjust indexes (composite order, covering), rewrite non-sargable predicates, then re-measure. Also check locks and waits, connection pool saturation and whether the working set fits in memory.

</details>

<details>
<summary>Explain write-ahead logging and why it makes steal/no-force buffer management safe.</summary>

Log records are flushed before the data pages they describe and before commit returns. With steal, an uncommitted change can reach disk, but the log holds undo information to roll it back. With no-force, a committed change may not be on disk yet, but the log holds redo information to reapply it. After a crash, recovery replays redo then undo from the log, preserving atomicity and durability.

</details>

<details>
<summary>Given a table with a composite primary key (student, course) and a column course_name, which normal form is violated and how do you fix it?</summary>

`course_name` depends only on `course`, a partial dependency on part of the key, which violates 2NF. Split it out: `courses(course, course_name)` and `enrollments(student, course, ...)` with a foreign key from enrollments to courses.

</details>

<details>
<summary>How would you choose between a relational database, a document store and a wide-column store for a new service?</summary>

Start from access patterns and consistency needs: relational for structured data with joins, constraints and transactions (default choice); document for hierarchical, variable-shape records read as a unit; wide-column for massive write throughput with known partition-key queries and tunable consistency. Also weigh team skills, operational maturity and scale. See [[databases/choosing-a-database]].

</details>

## Related

- [[dbms-introduction]] for the architecture and vocabulary behind the fundamentals
- [[sql-fundamentals]] for the SQL basics these questions assume
- [[acid-and-transactions]] for transactions in depth
- [[isolation-anomalies]] for the anomaly catalogue and isolation levels
- [[indexing-structures]] for index internals
- [[query-processing]] for optimiser and join questions
- [[distributed-databases]] for the distributed follow-ups
- [[system-design/system-design-interview]] for how database knowledge is used in design rounds
