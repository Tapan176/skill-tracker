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

## Explained simply

Think of a SQL query as an assembly line over a pile of spreadsheet rows.

1. `FROM`: bring the tables to the workbench (and glue them with joins).
2. `WHERE`: throw away rows that do not match the filter.
3. `GROUP BY`: sort the survivors into labelled boxes (one box per department).
4. `HAVING`: throw away whole boxes that do not meet a box-level rule ("at least 3 people").
5. `SELECT`: decide which columns and calculations to show for each box or row.
6. `ORDER BY` and `LIMIT`: arrange the output and keep only the first few.

NULL is a blank cell that means "we do not know". If you ask "is this blank equal to that blank?", the honest answer is "I do not know", and a filter only keeps rows for which the answer is a definite yes.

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
