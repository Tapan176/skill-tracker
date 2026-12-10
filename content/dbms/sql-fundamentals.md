---
title: "SQL fundamentals"
summary: "The SQL sublanguages (DDL, DML, DCL, TCL), the logical order in which a SELECT is evaluated, filtering, grouping with GROUP BY/HAVING, and NULL's three-valued logic with its classic traps."
parent: null
order: 40
level: beginner
tags: [dbms, sql, queries]
updated: 2026-12-09
sources:
  - https://www.postgresql.org/docs/current/sql-select.html
  - https://www.postgresql.org/docs/current/functions-comparison.html
  - https://www.postgresql.org/docs/current/queries-order.html
  - https://dev.mysql.com/doc/refman/8.4/en/select.html
  - https://www.sqlite.org/nulls.html
---

## TL;DR

**SQL** is the declarative language for relational databases: you describe the result, the optimizer picks the plan. It splits into DDL (structure), DML (data), DCL (permissions) and TCL (transactions). A `SELECT` is *written* starting with `SELECT` but *evaluated* in the order `FROM`, `WHERE`, `GROUP BY`, `HAVING`, `SELECT`, `DISTINCT`, `ORDER BY`, `LIMIT`. And `NULL` means "unknown", so comparisons give TRUE, FALSE or UNKNOWN (three-valued logic), which causes the most common SQL bugs.

## Explained simply

### The problem, before any jargon

A relational database stores data in **tables**: grids where each **row** is one thing (one employee) and each **column** is one property (name, department, salary). You need a way to ask questions like "average salary per department, only for departments with at least two people, highest first", and to change data safely.

**SQL** (Structured Query Language) is that way. It is **declarative**: you describe the result you want, not the steps to get it, and the database's **optimizer** chooses how to compute it. That is powerful, but it causes two classic surprises for beginners. First, the clauses of a query do not run in the order you write them, so some things you expect to work give errors. Second, SQL has a special value, **NULL**, for "unknown", and it does not behave like zero or an empty string. Most early SQL bugs come from one of those two.

### The picture to keep in your head

Think of a query as an assembly line in a workshop, processing a pile of paper rows. You write the order form starting with `SELECT`, but the workshop runs the stations in this order:

1. **FROM**: fetch the tables onto the workbench (and glue tables together with joins).
2. **WHERE**: a worker throws away individual rows that fail the filter.
3. **GROUP BY**: the survivors are sorted into labelled boxes, one per value (one box per department).
4. **HAVING**: whole boxes that fail a box-level rule ("at least 2 people") are thrown away.
5. **SELECT**: for each remaining row or box, write out the columns and calculations requested, and give them names (**aliases**, with `AS`).
6. **DISTINCT**: drop duplicate output lines, if asked.
7. **ORDER BY**: arrange the output.
8. **LIMIT**: keep only the first few.

Calculations that squash a box into one number (`COUNT`, `SUM`, `AVG`, `MIN`, `MAX`) are **aggregate functions**.

**NULL** is a blank cell meaning "we do not know". If you ask "is this blank equal to 'CS'?", the honest answer is not yes or no but **UNKNOWN**. The WHERE worker only keeps rows whose answer is a definite yes. This yes/no/unknown system is called **three-valued logic**.

The statements also come in four families: **DDL** shapes the tables (`CREATE`, `ALTER`, `DROP`), **DML** reads and changes rows (`SELECT`, `INSERT`, `UPDATE`, `DELETE`), **DCL** sets permissions (`GRANT`, `REVOKE`), and **TCL** groups changes into all-or-nothing transactions (`BEGIN`, `COMMIT`, `ROLLBACK`).

### Step by step: one report through the line

Table `emp`, salaries in thousands:

| id | name | dept | salary | bonus |
| --- | --- | --- | --- | --- |
| 1 | Asha | CS | 90 | 5 |
| 2 | Ben | CS | 80 | NULL |
| 3 | Chen | EE | 70 | NULL |
| 4 | Dev | EE | 95 | 10 |
| 5 | Eli | NULL | 60 | NULL |

The query:

```sql
SELECT dept, COUNT(*) AS headcount, COUNT(bonus) AS with_bonus, AVG(salary) AS avg_salary
FROM emp
WHERE salary >= 70
GROUP BY dept
HAVING COUNT(*) >= 2
ORDER BY avg_salary DESC;
```

1. **FROM**: all 5 rows on the bench.
2. **WHERE salary >= 70**: Eli (60) fails and is thrown out. 4 rows left.
3. **GROUP BY dept**: box CS holds Asha and Ben; box EE holds Chen and Dev.
4. **HAVING COUNT(*) >= 2**: both boxes have 2 rows, both stay.
5. **SELECT**: for CS, `COUNT(*)` = 2 rows; `COUNT(bonus)` = 1, because it counts only non-NULL bonuses (Ben's is blank); `AVG(salary)` = (90 + 80) / 2 = 85. For EE: 2, 1, (70 + 95) / 2 = 82.5.
6. **ORDER BY avg_salary DESC**: CS (85) first, then EE (82.5).

| dept | headcount | with_bonus | avg_salary |
| --- | --- | --- | --- |
| CS | 2 | 1 | 85.0 |
| EE | 2 | 1 | 82.5 |

Notice step 6 used the alias `avg_salary`. That works because ORDER BY runs after SELECT has named it. Now try `WHERE avg_salary > 80` or `WHERE COUNT(*) > 1`: both fail, because at station 2 no aliases or boxes exist yet. Conditions on aggregates belong in **HAVING**; plain row conditions belong in **WHERE**, where they also shrink the work early.

### Step by step: where NULL bites

Same table. Four questions that look simple:

1. `WHERE bonus = NULL`: for every row the answer is UNKNOWN (even when bonus is blank, "unknown equals unknown" is unknown). **0 rows.** The correct test is `WHERE bonus IS NULL`, which returns Ben, Chen and Eli.
2. `WHERE dept <> 'CS'`: Chen and Dev give yes. Eli's dept is NULL, so "unknown is not CS" is UNKNOWN, and Eli is silently dropped. If you wanted him, add `OR dept IS NULL` (or use `IS DISTINCT FROM 'CS'` in PostgreSQL).
3. `salary + bonus` for Ben: 80 + NULL = **NULL**. Arithmetic with an unknown gives an unknown. Use `salary + COALESCE(bonus, 0)` (COALESCE returns the first non-NULL value), giving 80.
4. `AVG(bonus)` over everyone: aggregates skip NULLs, so it is (5 + 10) / 2 = 7.5, not (5 + 10) / 5 = 3. Decide which one you mean.

A fifth trap is worth memorising: `x NOT IN (1, NULL)` is never true, because it means "x is not 1 AND x is not unknown", and the second half is UNKNOWN. Use `NOT EXISTS` instead.

### Changing data safely

`INSERT` adds rows, `UPDATE` changes them, `DELETE` removes them. An `UPDATE` or `DELETE` without a `WHERE` hits **every** row. A habit that saves careers: run the same `WHERE` as a `SELECT` first, then make the change inside `BEGIN`, check the reported row count, and `COMMIT` only if it looks right (otherwise `ROLLBACK`). `TRUNCATE` empties a whole table quickly, and `DROP` removes the table itself. In PostgreSQL even these can be rolled back inside a transaction; in MySQL and Oracle they commit immediately.

### Choosing column types, briefly

Use exact `numeric` for money, never floating point (`0.1 + 0.2` is not exactly `0.3` in floating point). Use `timestamptz` (PostgreSQL) and store times in UTC. Remember integer division: in PostgreSQL `1/2` is `0`.

### How to spot it

- A query returns zero rows and you compared with `= NULL`: use `IS NULL`.
- Rows with blank values vanish from a `<>` or `NOT IN` filter: three-valued logic.
- "Column does not exist" for an alias you just defined: you used it in WHERE, which runs before SELECT.
- "Aggregate functions are not allowed in WHERE": move the condition to HAVING.
- "Must appear in the GROUP BY clause": every selected column must be grouped or inside an aggregate.
- Totals come out NULL: a NULL inside the arithmetic; wrap it in COALESCE.

## Core idea

### The sublanguages

| Group | Purpose | Statements |
| --- | --- | --- |
| **DDL** (Data Definition) | Define and change structure | `CREATE`, `ALTER`, `DROP`, `TRUNCATE`, `RENAME` |
| **DML** (Data Manipulation) | Read and change rows | `SELECT` (sometimes called DQL), `INSERT`, `UPDATE`, `DELETE`, `MERGE` |
| **DCL** (Data Control) | Permissions | `GRANT`, `REVOKE` |
| **TCL** (Transaction Control) | Group statements atomically | `BEGIN`/`START TRANSACTION`, `COMMIT`, `ROLLBACK`, `SAVEPOINT` |

Notes worth knowing for interviews:

- `TRUNCATE` removes all rows quickly (no per-row work, resets identity in some engines). It is DDL in Oracle and MySQL (implicit commit); in PostgreSQL it is transactional and can be rolled back.
- `DELETE` is DML, logged per row, fires row triggers and takes a `WHERE`. `DROP` removes the table itself.
- In MySQL and Oracle most DDL causes an implicit commit; PostgreSQL and SQLite have **transactional DDL** (you can roll back a `CREATE TABLE`).

### Data types you need first

Integers (`smallint`, `int`, `bigint`), exact decimals (`numeric(p,s)`, use for money), floating point (`real`, `double precision`, inexact), text (`char(n)` fixed, `varchar(n)` bounded, `text`), booleans, `date`, `time`, `timestamp` / `timestamptz` (with time zone in PostgreSQL), `json`/`jsonb`, `uuid`. Never store money in floating point.

### Core statements

```sql
CREATE TABLE emp (id int PRIMARY KEY, name text NOT NULL, dept text, salary numeric(10,2), manager_id int);
ALTER TABLE emp ADD COLUMN hired date;
INSERT INTO emp (id, name, dept, salary) VALUES (1, 'Asha', 'CS', 90000);
UPDATE emp SET salary = salary * 1.05 WHERE dept = 'CS';
DELETE FROM emp WHERE id = 1;
```

Always give `UPDATE` and `DELETE` a `WHERE` and consider running them in a transaction first, so you can `ROLLBACK` if the affected-row count looks wrong.

### Logical order of evaluation

You write `SELECT ... FROM ... WHERE ...`, but the database conceptually executes:

```mermaid
flowchart LR
  A["FROM and JOIN"] --> B["WHERE"]
  B --> C["GROUP BY"]
  C --> D["HAVING"]
  D --> E["SELECT list and window functions"]
  E --> F["DISTINCT"]
  F --> G["ORDER BY"]
  G --> H["LIMIT / OFFSET"]
```

Consequences (these are the interview questions):

- `WHERE` runs **before** grouping, so it cannot use aggregates: `WHERE COUNT(*) > 1` is an error. Use `HAVING`.
- `WHERE` also cannot use a **column alias** defined in `SELECT`, because `SELECT` has not run yet (PostgreSQL rejects it; MySQL allows aliases in `GROUP BY`/`HAVING` and SQLite is permissive).
- `ORDER BY` runs after `SELECT`, so it **can** use aliases.
- Window functions run after `HAVING`, so they see grouped results (see [[advanced-sql]]).
- The optimizer may physically reorder work (push filters down), but the result must equal this logical order. See [[query-processing]].

### Filtering: WHERE

Operators: `=`, `<>` (or `!=`), `<`, `>`, `BETWEEN a AND b` (inclusive), `IN (list)`, `LIKE` (`%` any string, `_` one char), `IS NULL`, `AND`/`OR`/`NOT`. Precedence is `NOT`, then `AND`, then `OR`; parenthesise mixed conditions. `ILIKE` (PostgreSQL) is case-insensitive; `LIKE` case sensitivity depends on the engine and collation. A pattern with a leading wildcard (`LIKE '%abc'`) cannot use a normal B-tree index.

### Aggregation: GROUP BY and HAVING

An **aggregate function** collapses many rows to one value: `COUNT`, `SUM`, `AVG`, `MIN`, `MAX` (plus `STRING_AGG`/`GROUP_CONCAT`, `ARRAY_AGG`). `GROUP BY` partitions rows into groups and aggregates per group. Rule: every column in `SELECT` must be either in `GROUP BY` or inside an aggregate (PostgreSQL enforces, and also allows columns functionally dependent on a grouped primary key; MySQL with `ONLY_FULL_GROUP_BY`, on by default since 5.7, enforces similarly; SQLite does not).

- `COUNT(*)` counts rows; `COUNT(col)` counts non-NULL values; `COUNT(DISTINCT col)` counts distinct non-NULL values.
- Aggregates ignore NULLs (except `COUNT(*)`). `AVG` of `(10, NULL, 20)` is 15, not 10. `SUM` of an empty or all-NULL set is NULL, not 0.
- `HAVING` filters **groups** after aggregation; `WHERE` filters **rows** before. Put row-level filters in `WHERE` because it shrinks the data earlier.

### NULL and three-valued logic

`NULL` means **unknown or missing**. Any comparison with NULL yields **UNKNOWN**, not TRUE or FALSE. `WHERE` keeps only rows where the condition is TRUE; UNKNOWN rows are dropped.

| a | b | a AND b | a OR b | NOT a |
| --- | --- | --- | --- | --- |
| TRUE | UNKNOWN | UNKNOWN | TRUE | FALSE |
| FALSE | UNKNOWN | FALSE | UNKNOWN | TRUE |
| UNKNOWN | UNKNOWN | UNKNOWN | UNKNOWN | UNKNOWN |

Key rules:

- `NULL = NULL` is UNKNOWN. Use `IS NULL` / `IS NOT NULL`, or `IS DISTINCT FROM` (null-safe inequality; MySQL spells null-safe equality `<=>`).
- `NULL + 5` is NULL; `'a' || NULL` is NULL (Oracle treats empty string as NULL).
- `x NOT IN (1, 2, NULL)` is never TRUE: it expands to `x <> 1 AND x <> 2 AND x <> NULL`, and the last term is UNKNOWN. This is the **NOT IN trap**; use `NOT EXISTS` (see [[sql-joins]]).
- `COALESCE(a, b, ...)` returns the first non-NULL; `NULLIF(a, b)` returns NULL when `a = b` (a handy way to avoid divide-by-zero: `x / NULLIF(y, 0)`).
- `DISTINCT`, `GROUP BY`, `UNION` and `ORDER BY` treat NULLs as equal to each other (one group, one distinct value). Sort position of NULLs: PostgreSQL puts them last in ascending order by default (`NULLS FIRST/LAST` overrides); MySQL puts them first.
- `CASE WHEN x = NULL` never matches; write `CASE WHEN x IS NULL`.

### Other building blocks

- **Sorting and paging**: `ORDER BY a DESC, b`, `LIMIT n OFFSET m` (standard form `FETCH FIRST n ROWS ONLY`; SQL Server `TOP`). Large offsets are slow because skipped rows are still produced; prefer keyset pagination (`WHERE id > last_id ORDER BY id LIMIT n`).
- **Set operators**: `UNION [ALL]`, `INTERSECT`, `EXCEPT`.
- **Expressions**: `CASE`, `CAST`, string/date functions.
- **Subqueries**: queries inside queries (scalar, row, table); see [[sql-joins]].

### Data type families and set operators

Types fall into families, each with its own pitfalls.

| Family | Types | Use when | Watch out |
| --- | --- | --- | --- |
| Exact numeric | `smallint`, `int`, `bigint`, `numeric(p,s)` | Counts, ids, money | Integer division truncates in some engines |
| Approximate numeric | `real`, `double precision` | Scientific values | `0.1 + 0.2 <> 0.3`; never for money |
| Character | `char(n)`, `varchar(n)`, `text` | Names, codes | `char(n)` pads with spaces; collation affects sorting |
| Boolean | `boolean` | Flags | Three values: true, false, NULL |
| Date and time | `date`, `time`, `timestamp`, `timestamptz`, `interval` | Events, durations | Time zones; store UTC with `timestamptz` |
| Binary | `bytea`, `blob` | Files, hashes | Large blobs bloat tables; prefer object storage |
| Semi-structured | `json`, `jsonb`, arrays, `xml` | Flexible attributes | Harder to constrain and index |
| Identifier | `uuid`, serial/identity | Surrogate keys | Random UUIDs hurt index locality |

**Set operators** combine the results of two queries with the same number and compatible types of columns.

| Operator | Result | Duplicates | Example |
| --- | --- | --- | --- |
| `UNION` | rows in either query | removed | `SELECT city FROM customer UNION SELECT city FROM supplier` |
| `UNION ALL` | rows in either query | kept (faster, no sort or hash) | same, but every row |
| `INTERSECT` | rows in both | removed | customers who are also suppliers |
| `EXCEPT` (`MINUS` in Oracle) | rows in the first only | removed | customers who are not suppliers |

Use `UNION ALL` unless you truly need deduplication. MySQL added `INTERSECT` and `EXCEPT` only in 8.0.31.

## Example

### Sample data and a typical report

```sql
CREATE TABLE emp (id int PRIMARY KEY, name text, dept text, salary int, bonus int);
INSERT INTO emp VALUES
 (1,'Asha','CS',90,5),(2,'Ben','CS',80,NULL),(3,'Chen','EE',70,NULL),
 (4,'Dev','EE',95,10),(5,'Eli',NULL,60,NULL);

SELECT dept,
       COUNT(*)      AS headcount,
       COUNT(bonus)  AS with_bonus,
       AVG(salary)   AS avg_salary
FROM emp
WHERE salary >= 70           -- row filter first: removes Eli
GROUP BY dept
HAVING COUNT(*) >= 2         -- group filter
ORDER BY avg_salary DESC;
```

```text
 dept | headcount | with_bonus | avg_salary
------+-----------+------------+------------
 CS   |         2 |          1 |       85.0
 EE   |         2 |          1 |       82.5
```

`CS` (85.0) comes before `EE` (82.5) because of `DESC`. Note `COUNT(bonus)` skips NULLs (Ben and Chen have none). The row for Eli with `dept = NULL` was removed by `WHERE`; had it stayed, NULL would form its own group.

### The NULL traps

```sql
SELECT * FROM emp WHERE bonus = NULL;        -- 0 rows, always: comparison is UNKNOWN
SELECT * FROM emp WHERE bonus IS NULL;       -- Ben, Chen, Eli

SELECT name FROM emp WHERE dept <> 'CS';     -- Chen, Dev only; Eli (dept NULL) is dropped!
SELECT name FROM emp WHERE dept IS DISTINCT FROM 'CS';   -- Chen, Dev, Eli (PostgreSQL)

-- NOT IN with a NULL in the list returns nothing
SELECT name FROM emp
WHERE id NOT IN (SELECT x FROM (VALUES (1), (NULL)) AS v(x));          -- 0 rows
SELECT name FROM emp e
WHERE NOT EXISTS (SELECT 1 FROM (VALUES (1), (NULL)) AS v(x) WHERE v.x = e.id);  -- Ben, Chen, Dev, Eli

SELECT name, salary + COALESCE(bonus, 0) AS total FROM emp;   -- avoid NULL totals
```

### Evaluation order error

```sql
SELECT dept, COUNT(*) AS n FROM emp WHERE n > 1 GROUP BY dept;
-- ERROR: column "n" does not exist   (alias not available in WHERE)

SELECT dept, COUNT(*) AS n FROM emp GROUP BY dept HAVING COUNT(*) > 1 ORDER BY n;  -- correct
```

### Transactions and DCL in one script

```sql
BEGIN;
UPDATE emp SET salary = salary + 10 WHERE dept = 'EE';
-- check: SELECT ... ; looks wrong?  ->  ROLLBACK;
COMMIT;

GRANT SELECT ON emp TO analyst_role;     -- DCL
REVOKE SELECT ON emp FROM analyst_role;
```

## Pitfalls

- **`= NULL` instead of `IS NULL`.** Always returns no rows.
- **`NOT IN` against a subquery that can return NULL** returns an empty result. Prefer `NOT EXISTS`, or filter NULLs out.
- **`<>` silently dropping NULL rows.** `dept <> 'CS'` excludes rows where `dept` is NULL; add `OR dept IS NULL` or use `IS DISTINCT FROM`.
- **Aggregates and NULL.** `AVG` ignores NULLs (average of non-null values), `SUM` over no rows is NULL; wrap with `COALESCE` if you need 0.
- **`WHERE` vs `HAVING` confusion.** Move row filters to `WHERE` for speed and correctness; use `HAVING` only for aggregate conditions.
- **`SELECT *` in application code.** It breaks when columns are added or reordered and fetches unneeded data.
- **`UPDATE`/`DELETE` without `WHERE`.** Test with `SELECT` first and wrap in a transaction.
- **Integer division and floats.** `1/2` is 0 in PostgreSQL integer arithmetic; cast (`1::numeric / 2`). Do not use floats for money.
- **Relying on row order without `ORDER BY`**, or on `ORDER BY` with ties (add a unique tiebreaker for deterministic paging).

> **Note:** Dialects differ: `LIMIT` vs `TOP` vs `FETCH FIRST`, `||` vs `CONCAT`, identifier quoting (`"x"` in standard SQL and PostgreSQL, backticks in MySQL), and string-versus-NULL behaviour in Oracle. The concepts here are standard; check your engine's docs for syntax.

## Revision questions

<details>
<summary>Explain the logical order of evaluation of a SELECT statement.</summary>

`FROM`/joins, `WHERE`, `GROUP BY`, `HAVING`, `SELECT` (including window functions and aliases), `DISTINCT`, `ORDER BY`, then `LIMIT/OFFSET`. That is why `WHERE` cannot reference aggregates or select aliases but `ORDER BY` can use aliases.

</details>

<details>
<summary>What is the difference between WHERE and HAVING?</summary>

`WHERE` filters individual rows before grouping and cannot contain aggregates; `HAVING` filters groups after aggregation and can use aggregates. Row-level conditions belong in `WHERE` so fewer rows are grouped.

</details>

<details>
<summary>What is three-valued logic, and why does `NOT IN` return nothing when the list contains NULL?</summary>

SQL conditions evaluate to TRUE, FALSE or UNKNOWN, and `WHERE` keeps only TRUE. `x NOT IN (1, NULL)` means `x <> 1 AND x <> NULL`; the second term is UNKNOWN, so the whole expression is never TRUE. Use `NOT EXISTS` or exclude NULLs.

</details>

<details>
<summary>How do COUNT(*), COUNT(col) and COUNT(DISTINCT col) differ?</summary>

`COUNT(*)` counts rows including those with NULLs. `COUNT(col)` counts rows where `col` is not NULL. `COUNT(DISTINCT col)` counts distinct non-NULL values.

</details>

<details>
<summary>Differences between DELETE, TRUNCATE and DROP?</summary>

`DELETE` removes selected rows, is logged per row, fires triggers and can be rolled back. `TRUNCATE` removes all rows quickly with minimal logging and is not filterable (transactional in PostgreSQL, implicit commit in MySQL/Oracle). `DROP` removes the table definition and its data entirely.

</details>

<details>
<summary>Why is OFFSET-based pagination slow for deep pages and what is the alternative?</summary>

The database still generates and discards the skipped rows, so cost grows with the offset. Keyset (seek) pagination filters with `WHERE (sort_key) > (last_seen)` and uses an index, giving constant cost per page.

</details>

## Related

- [[sql-joins]] for combining tables, subqueries and EXISTS vs IN
- [[advanced-sql]] for window functions, CTEs and interview query patterns
- [[views-procedures-triggers]] for reusable logic stored in the database
- [[relational-model]] for the algebra behind each clause
- [[query-processing]] for how the optimizer reorders this logical plan
- [[backend/sql-indexes-queries]] for making these queries fast with indexes
- [[acid-and-transactions]] for what `BEGIN`/`COMMIT` guarantee
