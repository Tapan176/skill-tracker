---
title: "SQL joins and subqueries"
summary: "Inner, left, right, full, cross, self, semi and anti joins; scalar, correlated and derived-table subqueries; EXISTS versus IN and the NOT IN NULL trap, with worked examples and the classic traps."
parent: sql-fundamentals
order: 10
level: beginner
tags: [dbms, sql, joins, subqueries]
updated: 2026-12-09
sources:
  - https://www.postgresql.org/docs/current/queries-table-expressions.html
  - https://www.postgresql.org/docs/current/functions-subquery.html
  - https://dev.mysql.com/doc/refman/8.4/en/join.html
  - https://www.sqlite.org/lang_select.html
---

## TL;DR

A **join** combines rows from two tables on a condition. `INNER JOIN` keeps matches only; `LEFT`/`RIGHT`/`FULL` **outer joins** also keep unmatched rows from one or both sides, padded with NULLs; `CROSS JOIN` pairs every row with every row. **Semi** (`EXISTS`) and **anti** (`NOT EXISTS`) joins test for existence without multiplying rows. **Subqueries** nest a query inside another; **correlated** subqueries reference the outer row and conceptually run once per outer row.

## Explained simply

### The problem, before any jargon

Relational databases deliberately split information into separate tables so each fact is stored once. Employees live in one table, departments in another, and each employee row just holds a department number. That keeps data tidy, but people rarely want a number. They want "Ben works in Eng". To answer almost any real question, you have to put the pieces back together.

A **join** is how SQL puts them back together. The tricky part is not matching rows that fit, it is deciding what to do with rows that *do not* fit: an employee with no department, a department with no employees. Different joins answer that differently, and picking the wrong one silently drops or duplicates rows without any error.

### The picture to keep in your head

Imagine two stacks of index cards on a desk: an **employee stack** and a **department stack**. You are a clerk asked to pair them up.

- The rule you pair by ("the employee's department number equals the department's ID") is the **join condition**, written after `ON`.
- **INNER JOIN**: you only keep pairs that match. Any card with no partner goes in the bin.
- **LEFT JOIN** (a kind of **outer join**): every card from the left stack (the one named first) is kept. If it has no partner, you staple a blank card to it. Blank in SQL is **NULL**, which means "unknown or missing".
- **RIGHT JOIN**: the same, keeping every card from the right stack. People usually rewrite it as a LEFT JOIN with the tables swapped.
- **FULL JOIN**: nobody goes in the bin. Unpartnered cards from both stacks are kept, with blanks on the missing side.
- **CROSS JOIN**: you ignore any rule and pair every card with every card. Useful for "every size with every colour", a disaster by accident.
- **Self join**: you photocopy one stack and pair it with itself, for example each employee with their manager, who is also an employee.
- **Semi join**: you do not want pairs at all, just the left cards that *have at least one* partner, each kept once. **Anti join**: the left cards that have *no* partner.

A query nested inside another query is a **subquery**. If it looks at the current outer card each time ("the average salary of *this* employee's department"), it is a **correlated subquery**.

### Step by step: pairing four employees with three departments

The cards:

- Departments: 1 Eng, 2 Sales, 3 Legal.
- Employees: Asha (dept 1), Ben (dept 1), Chen (dept 2), Dev (no dept, NULL).

Run `FROM emp e LEFT JOIN dept d ON d.id = e.dept_id`, one employee at a time:

| Employee card | Looks for dept with id = | Partner found | Output row |
| --- | --- | --- | --- |
| Asha | 1 | Eng | Asha, Eng |
| Ben | 1 | Eng | Ben, Eng |
| Chen | 2 | Sales | Chen, Sales |
| Dev | NULL | none (NULL never equals anything) | Dev, NULL |

Four rows. Now compare the other joins on the same cards:

1. **INNER**: drop Dev, since he has no partner. 3 rows. Legal never appears either.
2. **LEFT** (as traced): 4 rows. Dev kept, Legal still absent, because Legal is on the right side.
3. **FULL**: Dev kept, and Legal is added with a blank employee: (NULL, Legal). 5 rows.
4. **CROSS**: every employee with every department, 4 × 3 = 12 rows.
5. **Anti join** "departments with no employees": only Legal.

Being able to predict those row counts (3, 4, 5, 12) before you run a query is the core skill.

### The NULL trap with NOT IN

A natural way to write "departments with no employees" is:

```sql
SELECT name FROM dept WHERE id NOT IN (SELECT dept_id FROM emp);
```

The subquery returns 1, 1, 2, NULL. Check Legal (id 3):

1. Is 3 different from 1? Yes. From 2? Yes.
2. Is 3 different from NULL? SQL cannot say, because NULL is unknown. The answer is **UNKNOWN**, not true.
3. "True and true and UNKNOWN" is UNKNOWN, and `WHERE` only keeps rows that are true.

Result: zero rows, with no error. `NOT EXISTS (SELECT 1 FROM emp e WHERE e.dept_id = d.id)` asks a different question ("is there any matching row?"), ignores the NULL and correctly returns Legal. Make `NOT EXISTS` your default for "has no match".

### Where you put a condition matters in outer joins

Say you want all employees, showing the department only if it is Eng. If you write the filter in `WHERE d.name = 'Eng'`, it runs *after* the pairing. Dev's blank card has NULL for the name, `NULL = 'Eng'` is UNKNOWN, and Dev is thrown out; Chen is thrown out too. Your LEFT JOIN has quietly become an INNER JOIN. Put the filter inside the pairing rule instead, `ON d.id = e.dept_id AND d.name = 'Eng'`, and all four employees stay, with only Asha and Ben showing a department. For inner joins this distinction does not matter; for outer joins it changes the answer.

### Why joins can multiply rows

If one department has many employees, joining departments to employees repeats the department once per employee. That is correct, but if you then `SUM` a department column such as its budget, you count it several times. Join a second child table (say, projects) at the same time and the rows multiply again. Aggregate each child table first, or use a semi join (`EXISTS`) when you only need to know a match exists. Reaching for `DISTINCT` to hide unexpected duplicates usually hides a wrong join.

### How you will use this

- Default to INNER JOIN when both sides must exist, LEFT JOIN when the left side must always appear.
- Before running a join, predict the row count; if the result is much larger, look for a missing or wrong `ON` condition.
- Use `NOT EXISTS` for "rows with no match", never `NOT IN` on a column that can be NULL.
- Put filters on the optional side of an outer join in `ON`, not `WHERE`.
- Join a table to itself with two aliases for hierarchies like employee and manager.
- Index the columns you join on, especially foreign keys, so the database does not scan whole tables.

## Core idea

### Sample data

```sql
CREATE TABLE dept (id int PRIMARY KEY, name text);
CREATE TABLE emp  (id int PRIMARY KEY, name text, dept_id int, manager_id int);
INSERT INTO dept VALUES (1,'Eng'),(2,'Sales'),(3,'Legal');
INSERT INTO emp VALUES (1,'Asha',1,NULL),(2,'Ben',1,1),(3,'Chen',2,1),(4,'Dev',NULL,2);
```

Asha, Ben (Eng), Chen (Sales), Dev (no department). Legal has no employees.

### Join types

```mermaid
flowchart LR
  subgraph IN["INNER: both sides match"]
    A1["emp with dept"]
  end
  subgraph LE["LEFT: all emp, dept or NULL"]
    A2["emp including Dev"]
  end
  subgraph FU["FULL: everything from both"]
    A3["emp and dept incl. Legal"]
  end
```

| Join | Keeps | Unmatched rows | SQL |
| --- | --- | --- | --- |
| **INNER JOIN** | rows with a match on both sides | dropped | `FROM emp e JOIN dept d ON d.id = e.dept_id` |
| **LEFT (OUTER) JOIN** | all left rows | left kept, right columns NULL | `LEFT JOIN` |
| **RIGHT (OUTER) JOIN** | all right rows | right kept, left columns NULL | `RIGHT JOIN` (rewrite as LEFT by swapping tables) |
| **FULL (OUTER) JOIN** | all rows from both | both kept, NULL padding | `FULL JOIN` (not in MySQL; emulate with `UNION`) |
| **CROSS JOIN** | every pair (Cartesian product) | n/a | `CROSS JOIN` or comma |
| **SELF JOIN** | a table joined to itself via aliases | per join type | `emp e JOIN emp m ON m.id = e.manager_id` |
| **NATURAL JOIN** | join on all same-named columns | dropped | avoid; breaks silently when columns change |
| **Semi join** | left rows that **have** a match, no duplicates, left columns only | dropped | `WHERE EXISTS (...)` / `IN` |
| **Anti join** | left rows with **no** match | kept | `WHERE NOT EXISTS (...)` or `LEFT JOIN ... WHERE r.key IS NULL` |

Results on the sample data:

- `INNER`: Asha-Eng, Ben-Eng, Chen-Sales (3 rows; Dev and Legal vanish).
- `LEFT emp -> dept`: adds Dev with dept NULL (4 rows).
- `FULL`: adds both Dev and the Legal department (5 rows).
- `CROSS`: 4 x 3 = 12 rows.

**ON vs USING.** `ON a.x = b.y` is general. `USING (id)` works when the column has the same name in both tables and outputs it once.

### ON vs WHERE in outer joins

For an inner join, moving a condition between `ON` and `WHERE` does not change results. For an **outer** join it does:

- A condition in `ON` decides **what matches**; unmatched left rows still appear with NULLs.
- A condition in `WHERE` filters the **final** rows. A `WHERE d.name = 'Eng'` on the right table removes the NULL-padded rows and silently turns the LEFT JOIN into an inner join.

To keep all employees but only join Eng departments, write `LEFT JOIN dept d ON d.id = e.dept_id AND d.name = 'Eng'`.

### How joins run (briefly)

The optimizer picks a **join algorithm**: **nested loop** (good for a small outer side with an index on the inner), **hash join** (build a hash table on the smaller input; good for large unsorted equi-joins), **merge join** (both inputs sorted on the key). See [[query-processing]]. As a developer your job is to write the correct logical join and ensure join columns are indexed ([[backend/sql-indexes-queries]]).

Join cardinality matters: joining a 1:N relationship multiplies parent rows by their child count, so `SUM` over the parent column after a join over-counts. Aggregate first or use a semijoin.

### Subqueries

A **subquery** is a `SELECT` inside another statement.

| Kind | Returns | Where used |
| --- | --- | --- |
| **Scalar** | one value | in `SELECT` list, `WHERE x = (SELECT ...)` (error if more than one row) |
| **Row / column** | one row, or one column | `IN (SELECT ...)`, `= ANY (...)`, `ROW(...) = (SELECT ...)` |
| **Table / derived table** | a result set | `FROM (SELECT ...) AS t` (alias required), CTEs |
| **Correlated** | depends on outer row | `WHERE salary > (SELECT AVG(salary) FROM emp e2 WHERE e2.dept_id = e.dept_id)` |

A **correlated subquery** references a column from the outer query, so conceptually it is re-evaluated for each outer row. Modern optimizers often **decorrelate** it into a join or hash semijoin; do not assume it is slow, but check the plan.

### EXISTS vs IN

- `x IN (subquery)`: true if `x` equals any value in the set.
- `EXISTS (subquery)`: true if the subquery returns at least one row; the select list is irrelevant (`SELECT 1`).

| | `IN` | `EXISTS` |
| --- | --- | --- |
| Handles NULLs in the subquery | `NOT IN` returns nothing if the set has a NULL | `NOT EXISTS` is safe |
| Correlation | usually uncorrelated | correlated by nature |
| Multi-column match | row constructor `(a,b) IN (...)` in some engines | natural with any condition |
| Performance | modern optimizers rewrite both to semi-joins; usually equal | same; `EXISTS` can short-circuit |

Use `EXISTS`/`NOT EXISTS` as the default for existence checks, especially negative ones. Older MySQL versions (before 5.6 / 8.0) handled `IN (subquery)` poorly, which created the myth that it is always slow.

### Set-based replacements

- **Anti join** by outer join: `SELECT d.* FROM dept d LEFT JOIN emp e ON e.dept_id = d.id WHERE e.id IS NULL;` (departments with no employees).
- **Semi join** with `EXISTS` avoids duplicates that an inner join would produce.
- **Lateral joins** (`LATERAL` in PostgreSQL/MySQL 8, `CROSS APPLY` in SQL Server) let a subquery in `FROM` reference earlier tables: "top 3 orders per customer".

## Example

### Join results

```sql
SELECT e.name, d.name AS dept
FROM emp e
LEFT JOIN dept d ON d.id = e.dept_id
ORDER BY e.id;
```

```text
 name | dept
------+-------
 Asha | Eng
 Ben  | Eng
 Chen | Sales
 Dev  | NULL
```

```sql
-- Full join: departments without employees AND employees without departments
SELECT e.name, d.name AS dept
FROM emp e FULL JOIN dept d ON d.id = e.dept_id;
-- adds the row (NULL, Legal)
```

### Self join: employee and manager

```sql
SELECT e.name AS employee, m.name AS manager
FROM emp e
LEFT JOIN emp m ON m.id = e.manager_id;
```

```text
 employee | manager
----------+---------
 Asha     | NULL
 Ben      | Asha
 Chen     | Asha
 Dev      | Ben
```

### Correlated subquery: above-average earners

```sql
CREATE TABLE pay (emp_id int, salary int);
INSERT INTO pay VALUES (1,100),(2,80),(3,70),(4,60);

SELECT e.name
FROM emp e JOIN pay p ON p.emp_id = e.id
WHERE p.salary > (
  SELECT AVG(p2.salary)
  FROM pay p2 JOIN emp e2 ON e2.id = p2.emp_id
  WHERE e2.dept_id = e.dept_id           -- correlation on the outer row
);
```

Only Eng has more than one paid employee with a department: avg of Asha (100) and Ben (80) is 90, so Asha qualifies. Chen's department average is his own salary (not strictly greater), and Dev has `dept_id` NULL, so `e2.dept_id = NULL` is UNKNOWN and the subquery returns NULL, excluding him. Result: Asha.

### Anti join, three ways

```sql
-- 1) NOT EXISTS (preferred)
SELECT d.name FROM dept d
WHERE NOT EXISTS (SELECT 1 FROM emp e WHERE e.dept_id = d.id);

-- 2) LEFT JOIN ... IS NULL
SELECT d.name FROM dept d LEFT JOIN emp e ON e.dept_id = d.id WHERE e.id IS NULL;

-- 3) NOT IN: broken here, because emp.dept_id contains NULL (Dev)
SELECT d.name FROM dept d WHERE d.id NOT IN (SELECT dept_id FROM emp);   -- 0 rows!
```

First two return `Legal`; the third returns nothing because of the NULL in the subquery.

### The ON vs WHERE trap

```sql
SELECT e.name, d.name
FROM emp e LEFT JOIN dept d ON d.id = e.dept_id
WHERE d.name = 'Eng';          -- Dev disappears: effectively an INNER JOIN

SELECT e.name, d.name
FROM emp e LEFT JOIN dept d ON d.id = e.dept_id AND d.name = 'Eng';  -- all 4 employees; only Eng ones show a dept
```

### Top-N per group with LATERAL (PostgreSQL / MySQL 8.0.14+)

```sql
SELECT d.name, top.name AS earner, top.salary
FROM dept d
CROSS JOIN LATERAL (
  SELECT e.name, p.salary FROM emp e JOIN pay p ON p.emp_id = e.id
  WHERE e.dept_id = d.id ORDER BY p.salary DESC LIMIT 1
) top;
```

## Pitfalls

- **Row multiplication.** Joining a parent to several child tables at once creates a cross product per parent; aggregates then over-count. Aggregate each child first.
- **Outer join turned inner by `WHERE`.** A filter on the optional side in `WHERE` removes the NULL rows. Put it in `ON`.
- **`NOT IN` with NULLs.** Returns empty. Use `NOT EXISTS`.
- **Joining on NULL-able columns.** `NULL = NULL` is not true, so rows with NULL keys never match in an `=` join.
- **Missing join condition** yields a Cartesian product (a million-by-million join will take your database down). Always check row counts.
- **`SELECT *` over a join** with duplicate column names (`id`, `name`) produces ambiguous or overwritten columns in drivers.
- **Scalar subquery returning more than one row** raises an error at runtime when data changes. Use `LIMIT 1` with an `ORDER BY` or an aggregate deliberately.
- **Unindexed join columns**, especially foreign keys in PostgreSQL, cause full scans.
- **`DISTINCT` as a bandage** for duplicates created by a bad join hides logic errors and costs a sort or hash.

> **Note:** MySQL did not support `FULL OUTER JOIN` as of 8.4; emulate it with `LEFT JOIN ... UNION ... RIGHT JOIN`. SQLite added `RIGHT` and `FULL OUTER JOIN` in version 3.39 (2022).

## Revision questions

<details>
<summary>Explain the difference between INNER, LEFT, RIGHT and FULL joins.</summary>

Inner keeps only rows that match on both sides. Left keeps all rows from the left table, filling right columns with NULL when there is no match; right is the mirror image; full keeps unmatched rows from both sides.

</details>

<details>
<summary>What is the difference between EXISTS and IN? Which is safer for negation?</summary>

Both test membership and modern optimizers turn them into semi-joins. `NOT IN` returns no rows if the subquery yields any NULL because of three-valued logic, whereas `NOT EXISTS` ignores NULLs and is the safe choice for anti-joins.

</details>

<details>
<summary>What is a correlated subquery and how can it be rewritten?</summary>

A subquery that references columns of the outer query and is logically evaluated per outer row. It can often be rewritten as a join with a pre-aggregated derived table, a window function, or an `EXISTS` semi-join, and optimizers may decorrelate it automatically.

</details>

<details>
<summary>How do you find rows in A that have no match in B?</summary>

`SELECT ... FROM A WHERE NOT EXISTS (SELECT 1 FROM B WHERE B.key = A.key)` or `A LEFT JOIN B ON ... WHERE B.key IS NULL`. Avoid `NOT IN` unless `B.key` is declared `NOT NULL`.

</details>

<details>
<summary>Why can `LEFT JOIN ... WHERE right.col = 'x'` behave like an inner join?</summary>

Unmatched left rows have NULL in the right columns; `NULL = 'x'` is UNKNOWN, so the `WHERE` drops them. Putting the condition in the `ON` clause restricts which right rows match without removing left rows.

</details>

<details>
<summary>How would you get the employee and their manager's name from one table?</summary>

Self join with aliases: `FROM emp e LEFT JOIN emp m ON m.id = e.manager_id`, using LEFT so the top-level employee with a NULL manager still appears.

</details>

## Related

- [[sql-fundamentals]] for NULL logic and the evaluation order used above
- [[advanced-sql]] for window functions and recursive CTEs that replace many self joins
- [[relational-model]] for join, semijoin and antijoin in relational algebra
- [[query-processing]] for nested-loop, hash and merge join algorithms
- [[indexing-structures]] for indexes that make joins fast
- [[backend/sql-indexes-queries]] for practical query tuning
- [[keys-and-constraints]] for foreign keys, the usual join columns
