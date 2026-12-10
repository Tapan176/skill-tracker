---
title: "Advanced SQL: window functions, CTEs and recursion"
summary: "Window functions (ROW_NUMBER, RANK, LAG, running totals, frames), CTEs and recursive CTEs, conditional aggregation and pivoting, plus the classic interview queries: nth highest salary, deduplication, gaps and islands."
parent: sql-fundamentals
order: 20
level: intermediate
tags: [dbms, sql, window-functions, cte]
updated: 2026-12-09
sources:
  - https://www.postgresql.org/docs/current/tutorial-window.html
  - https://www.postgresql.org/docs/current/functions-window.html
  - https://www.postgresql.org/docs/current/queries-with.html
  - https://dev.mysql.com/doc/refman/8.4/en/window-functions.html
  - https://www.sqlite.org/windowfunctions.html
---

## TL;DR

A **window function** computes a value for each row over a related set of rows (its **window**) without collapsing rows the way `GROUP BY` does: ranks, running totals, previous-row comparisons. A **CTE** (`WITH name AS (...)`) names a subquery so complex queries read top to bottom, and a **recursive CTE** walks hierarchies and graphs. Together they solve most interview queries: top-N per group, nth highest, deduplication, gaps and islands, and pivoting.

## Explained simply

### The problem, before any jargon

Plain SQL is good at two things: listing rows (`SELECT ... WHERE`) and summarising them (`GROUP BY dept` gives one line per department with a total or average). Many everyday questions sit awkwardly between the two:

- "Show every employee, and next to each one, their rank within their department."
- "For each day, show sales and the change from the previous day."
- "Who are the top 2 earners in each department?"
- "List everyone in the CEO's reporting chain, however deep it goes."

With `GROUP BY` you lose the individual rows. Without it you cannot see neighbouring rows. **Window functions**, **CTEs** and **recursive CTEs** are the modern tools for exactly these questions, and they are the backbone of most SQL interview problems.

### The picture to keep in your head

Think of employees standing in a hall.

- `GROUP BY dept` sends everyone home and keeps one summary card per department. Rows collapse.
- A **window function** keeps everyone in the hall and hands each person a card with extra information computed from people around them: "you are 2nd in your department", "the person before you sold 5 fewer". Every row survives and gains a new column.
- **`PARTITION BY dept`** splits the hall into rooms, one per department. Each room is handled separately. (Leave it out and the whole hall is one room.)
- **`ORDER BY` inside `OVER (...)`** lines people up inside each room, for example by salary from highest to lowest.
- The **frame** is which neighbours a person can see when computing their card: "everyone from the front of the line up to me" gives a **running total**.
- A **CTE** (`WITH name AS (...)`) is a named whiteboard: you compute an intermediate result, give it a name, and the next step reads from it. Queries then read top to bottom like a story.
- A **recursive CTE** is a whiteboard that keeps adding rows to itself: start with a first row (the **anchor**), then repeatedly add rows linked to the rows added last time, until a round adds nothing new.

### Step by step: ranking inside departments

Table `emp`:

| name | dept | salary |
| --- | --- | --- |
| Asha | Eng | 100 |
| Ben | Eng | 100 |
| Chen | Eng | 90 |
| Dev | Ops | 80 |
| Eli | Ops | 70 |
| Fay | Ops | 70 |

Query: `RANK() OVER (PARTITION BY dept ORDER BY salary DESC)`, plus `ROW_NUMBER()` and `DENSE_RANK()` over the same window.

1. **Partition.** Two rooms: Eng (Asha, Ben, Chen) and Ops (Dev, Eli, Fay).
2. **Order inside each room.** Eng: 100, 100, 90. Ops: 80, 70, 70.
3. **Number people.** `ROW_NUMBER` just counts 1, 2, 3, picking an arbitrary order between ties. `RANK` gives tied people the same number and then skips: 1, 1, 3. `DENSE_RANK` gives ties the same number without skipping: 1, 1, 2.
4. **Keep every row.** All six employees come back, each with the new columns.

| name | dept | salary | ROW_NUMBER | RANK | DENSE_RANK |
| --- | --- | --- | --- | --- | --- |
| Asha | Eng | 100 | 1 | 1 | 1 |
| Ben | Eng | 100 | 2 | 1 | 1 |
| Chen | Eng | 90 | 3 | 3 | 2 |
| Dev | Ops | 80 | 1 | 1 | 1 |
| Eli | Ops | 70 | 2 | 2 | 2 |
| Fay | Ops | 70 | 3 | 2 | 2 |

5. **Filter by rank.** You want "top 2 salary levels per department", so you try `WHERE DENSE_RANK() ... <= 2`. That fails: SQL computes `WHERE` *before* window functions, so the rank does not exist yet at that point. The fix is a CTE: compute the rank in `WITH ranked AS (...)`, then `SELECT * FROM ranked WHERE d <= 2`. Here all six qualify, since each department has only two salary levels.

"Second highest salary overall" works the same way: `DENSE_RANK() OVER (ORDER BY salary DESC)` with no partition gives 100 rank 1, 90 rank 2, so the answer is 90. With `RANK` the 90 would get rank 3, and "rank 2" would not exist. That is why interviews care about the difference.

### Step by step: comparing with the previous row

Daily sales: 10, 15, 12, 20 for 1 to 4 December 2026.

| day | amount | `LAG(amount)` | change | running total |
| --- | --- | --- | --- | --- |
| Dec 1 | 10 | NULL | NULL | 10 |
| Dec 2 | 15 | 10 | 5 | 25 |
| Dec 3 | 12 | 15 | -3 | 37 |
| Dec 4 | 20 | 12 | 8 | 57 |

**`LAG(amount)`** reads the value from the previous row in the window's order (and `LEAD` reads the next one). The first day has no previous row, so it gets NULL. The running total is `SUM(amount) OVER (ORDER BY day ROWS UNBOUNDED PRECEDING)`: each row sums from the first row up to itself. Write `ROWS` explicitly: the default frame lumps rows with equal sort values together.

### Step by step: walking a hierarchy

`manager_id` links each employee to their boss: Asha has none, Ben, Chen and Dev report to Asha, Eli and Fay report to Dev.

1. **Anchor:** select people with no manager. Result so far: Asha (depth 1).
2. **Round 1:** join `emp` to the rows added in the last round on `manager_id`. Adds Ben, Chen, Dev (depth 2).
3. **Round 2:** adds Eli and Fay, whose manager Dev was added in round 1 (depth 3).
4. **Round 3:** nobody reports to Ben, Chen, Eli or Fay, so no new rows. Recursion stops.

The two parts are glued with `UNION ALL`. If the data could contain a loop (A manages B, B manages A), the recursion would never stop, so real queries add a depth limit or track the path already visited.

### Other moving parts in one sentence each

- **Deduplication**: number rows with `ROW_NUMBER() OVER (PARTITION BY the columns that define a duplicate ORDER BY id)` and delete those numbered above 1.
- **Pivot** (rows into columns): `SUM(CASE WHEN status = 'paid' THEN amount ELSE 0 END) AS paid`, one such expression per new column.
- **Gaps and islands** (runs of consecutive values): for ids 1, 2, 3, 7, 8, 10, `id - ROW_NUMBER()` gives 0, 0, 0, 3, 3, 4, and grouping by that difference finds the runs 1 to 3, 7 to 8 and 10.

### How to spot it

- The question says "per group" but also wants individual rows: window function with `PARTITION BY`.
- "Top N per", "nth highest", "rank": `ROW_NUMBER`, `RANK` or `DENSE_RANK`, chosen by how ties should behave.
- "Compared with the previous", "growth", "time since last": `LAG` or `LEAD`.
- "Running", "cumulative", "moving": an aggregate with `OVER (ORDER BY ... ROWS ...)`.
- "Tree", "chain", "all descendants", "reporting line": a recursive CTE.
- You need to filter on a computed rank: wrap it in a CTE first.

## Core idea

### Window functions

Syntax: `function(...) OVER (PARTITION BY ... ORDER BY ... frame)`.

- `PARTITION BY` splits rows into independent groups (like `GROUP BY` but rows survive).
- `ORDER BY` inside `OVER` orders rows within each partition.
- The **frame** (`ROWS` / `RANGE` / `GROUPS BETWEEN ... AND ...`) selects which rows around the current row the function sees.

Window functions run after `WHERE`, `GROUP BY` and `HAVING` in the logical order ([[sql-fundamentals]]), so you **cannot filter on them in the same query's `WHERE`**. Wrap the query in a CTE or subquery and filter outside.

| Family | Functions | Notes |
| --- | --- | --- |
| **Ranking** | `ROW_NUMBER()`, `RANK()`, `DENSE_RANK()`, `NTILE(n)`, `PERCENT_RANK()` | See the tie behaviour below |
| **Offset** | `LAG(col, n, default)`, `LEAD(col, n, default)`, `FIRST_VALUE`, `LAST_VALUE`, `NTH_VALUE` | Compare to previous/next row |
| **Aggregate as window** | `SUM`, `AVG`, `COUNT`, `MIN`, `MAX` `OVER (...)` | Running totals, moving averages |

**Ranking with ties.** For salaries 100, 100, 90:

| salary | ROW_NUMBER | RANK | DENSE_RANK |
| --- | --- | --- | --- |
| 100 | 1 | 1 | 1 |
| 100 | 2 | 1 | 1 |
| 90 | 3 | 3 | 2 |

`ROW_NUMBER` is always unique (arbitrary among ties unless you add a tiebreaker), `RANK` leaves gaps after ties, `DENSE_RANK` does not.

**Frames.** With `ORDER BY` present and no frame specified, the default is `RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW`: a running aggregate, where rows with equal sort keys (peers) are included together. Without `ORDER BY`, the frame is the whole partition. For a precise running total use `ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW`. Gotcha: `LAST_VALUE` with the default frame returns the current row's peer, not the partition's last row; specify `ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING`.

Availability: window functions arrived in the SQL:2003 standard; PostgreSQL 8.4, MySQL 8.0, SQLite 3.25, SQL Server 2005+ and Oracle 8i support them. MySQL 5.7 does not.

```mermaid
flowchart LR
  A["Rows after WHERE/GROUP BY"] --> B["PARTITION BY dept"]
  B --> C["ORDER BY salary DESC inside each partition"]
  C --> D["Apply frame and function per row"]
  D --> E["Every input row kept, with a new column"]
```

### Common table expressions (CTEs)

```sql
WITH dept_avg AS (
  SELECT dept_id, AVG(salary) AS avg_sal FROM emp GROUP BY dept_id
)
SELECT e.name, e.salary, d.avg_sal
FROM emp e JOIN dept_avg d USING (dept_id)
WHERE e.salary > d.avg_sal;
```

CTEs improve readability and let you reuse a subquery. Performance note: in PostgreSQL 12+ non-recursive, side-effect-free CTEs referenced once are **inlined** like subqueries; `MATERIALIZED` / `NOT MATERIALIZED` keywords control this. Before 12 every CTE was an optimization fence. MySQL 8 and SQLite also merge simple CTEs.

### Recursive CTEs

A **recursive CTE** has an **anchor** (non-recursive) part and a **recursive** part that references the CTE itself, combined with `UNION ALL` (or `UNION` to remove duplicates and stop cycles). The engine runs the anchor, then repeatedly runs the recursive part on the rows produced in the previous round until no new rows appear. This lets SQL express **transitive closure**, which plain relational algebra cannot (see [[relational-model]]).

```mermaid
flowchart TB
  A["Anchor: top-level rows"] --> W["Working set"]
  W --> R["Recursive step joins CTE with table"]
  R --> W
  R --> O["Result accumulates all rounds"]
```

Uses: org charts, category trees, bill of materials, graph reachability, generating number or date series. Guard against infinite loops on cyclic data with a depth counter, a visited path array, or `UNION` (distinct); PostgreSQL also has `CYCLE` (v14+) and MySQL has `cte_max_recursion_depth` (default 1000).

### Conditional aggregation and pivoting

`GROUP BY` produces rows; to turn row values into columns (a **pivot**), use conditional aggregation, which is portable across all engines:

```sql
SUM(CASE WHEN status = 'paid' THEN amount ELSE 0 END) AS paid
```

SQL Server and Oracle have a `PIVOT` clause; PostgreSQL has `crosstab()` in the `tablefunc` extension and the standard `FILTER` clause: `SUM(amount) FILTER (WHERE status = 'paid')`. **Unpivot** (columns to rows) is done with `UNION ALL`, `CROSS JOIN LATERAL (VALUES ...)` or `UNPIVOT`.

Related grouping extensions: `ROLLUP`, `CUBE`, `GROUPING SETS` produce subtotals and grand totals in one pass.

### Classic interview patterns

1. **Nth highest salary**: `DENSE_RANK() OVER (ORDER BY salary DESC)` then filter `= n`. Alternative: `SELECT DISTINCT salary FROM emp ORDER BY salary DESC LIMIT 1 OFFSET n-1` (returns no row if fewer than n distinct salaries; wrap in a scalar subquery to return NULL).
2. **Top N per group**: `ROW_NUMBER() OVER (PARTITION BY group ORDER BY metric DESC)` then `rn <= N`.
3. **Deduplicate**: `ROW_NUMBER() OVER (PARTITION BY natural_key ORDER BY id)` and delete where `rn > 1`.
4. **Compare with previous row** (growth, time between events): `LAG`.
5. **Running total / moving average**: `SUM(...) OVER (ORDER BY ... ROWS BETWEEN n PRECEDING AND CURRENT ROW)`.
6. **Gaps and islands** (consecutive runs): `value - ROW_NUMBER()` is constant within a run of consecutive values, so group by that difference.
7. **Employees earning more than their manager**: self join (see [[sql-joins]]).
8. **Consecutive days of activity**, **sessionization** (new session when gap above 30 minutes): `LAG` + running `SUM` of a "new session" flag.

### Window frame modes and GROUP BY extensions

**Frame modes.** The frame unit changes what "n rows away" means.

| Mode | Counts | Example | Notes |
| --- | --- | --- | --- |
| `ROWS` | physical rows | `ROWS BETWEEN 2 PRECEDING AND CURRENT ROW` (3-row moving average) | Deterministic; use for running totals |
| `RANGE` | value distance in the `ORDER BY` key, peers included | `RANGE BETWEEN INTERVAL '7 days' PRECEDING AND CURRENT ROW` | Needs one numeric or date sort key for offsets |
| `GROUPS` | peer groups (sets of equal sort keys) | `GROUPS BETWEEN 1 PRECEDING AND CURRENT ROW` | PostgreSQL 11+, SQLite 3.28+ |

Frame bounds are `UNBOUNDED PRECEDING`, `n PRECEDING`, `CURRENT ROW`, `n FOLLOWING`, `UNBOUNDED FOLLOWING`. Window functions also include **distribution** functions (`CUME_DIST`, `PERCENT_RANK`) and **aggregate** ones used over a frame.

**Grouping extensions.** These produce subtotals in one pass instead of several `UNION ALL` queries.

| Clause | Produces | Example |
| --- | --- | --- |
| `GROUPING SETS ((a), (b), ())` | exactly the listed groupings | totals by region, by product, and grand total |
| `ROLLUP (year, month)` | hierarchy: (year, month), (year), () | yearly and monthly subtotals plus grand total |
| `CUBE (region, product)` | every combination of the columns | all cross-tab subtotals |

`GROUPING(col)` returns 1 on subtotal rows where `col` is rolled up, to tell them apart from real NULLs. MySQL supports `WITH ROLLUP` only.

## Example

### Data

```sql
CREATE TABLE emp (id int PRIMARY KEY, name text, dept text, salary int, manager_id int);
INSERT INTO emp VALUES
 (1,'Asha','Eng',100,NULL),(2,'Ben','Eng',100,1),(3,'Chen','Eng',90,1),
 (4,'Dev','Ops',80,1),(5,'Eli','Ops',70,4),(6,'Fay','Ops',70,4);
```

### Ranking and top-N per group

```sql
SELECT name, dept, salary,
       ROW_NUMBER() OVER w AS rn,
       RANK()       OVER w AS rnk,
       DENSE_RANK() OVER w AS drnk
FROM emp
WINDOW w AS (PARTITION BY dept ORDER BY salary DESC);   -- named window
```

```text
 name | dept | salary | rn | rnk | drnk
------+------+--------+----+-----+------
 Asha | Eng  |    100 |  1 |   1 |    1
 Ben  | Eng  |    100 |  2 |   1 |    1
 Chen | Eng  |     90 |  3 |   3 |    2
 Dev  | Ops  |     80 |  1 |   1 |    1
 Eli  | Ops  |     70 |  2 |   2 |    2
 Fay  | Ops  |     70 |  3 |   2 |    2
```

Top 2 distinct salary levels per department:

```sql
WITH ranked AS (
  SELECT name, dept, salary, DENSE_RANK() OVER (PARTITION BY dept ORDER BY salary DESC) AS d
  FROM emp
)
SELECT * FROM ranked WHERE d <= 2;
```

### Nth highest salary (n = 2)

```sql
-- Window approach: handles ties and works for any n
SELECT DISTINCT salary
FROM (SELECT salary, DENSE_RANK() OVER (ORDER BY salary DESC) AS d FROM emp) t
WHERE d = 2;                 -- 90

-- Portable, returns NULL when absent
SELECT (SELECT DISTINCT salary FROM emp ORDER BY salary DESC LIMIT 1 OFFSET 1) AS second_highest;
```

### LAG and running totals

```sql
CREATE TABLE sales (day date, amount int);
INSERT INTO sales VALUES ('2026-12-01',10),('2026-12-02',15),('2026-12-03',12),('2026-12-04',20);

SELECT day, amount,
       amount - LAG(amount) OVER (ORDER BY day)                         AS change_vs_prev,
       SUM(amount) OVER (ORDER BY day ROWS UNBOUNDED PRECEDING)         AS running_total,
       AVG(amount) OVER (ORDER BY day ROWS BETWEEN 1 PRECEDING AND CURRENT ROW) AS avg_2day
FROM sales;
```

```text
    day     | amount | change_vs_prev | running_total | avg_2day
------------+--------+----------------+---------------+----------
 2026-12-01 |     10 |           NULL |            10 |     10.0
 2026-12-02 |     15 |              5 |            25 |     12.5
 2026-12-03 |     12 |             -3 |            37 |     13.5
 2026-12-04 |     20 |              8 |            57 |     16.0
```

### Deduplicate rows

```sql
DELETE FROM emp
WHERE id IN (
  SELECT id FROM (
    SELECT id, ROW_NUMBER() OVER (PARTITION BY name, dept ORDER BY id) AS rn FROM emp
  ) t WHERE rn > 1          -- keep the lowest id per (name, dept)
);
```

In PostgreSQL you can also use `ctid`; always check with `SELECT` first and run inside a transaction. To prevent recurrence add a `UNIQUE (name, dept)` constraint ([[keys-and-constraints]]).

### Recursive CTE: management chain

```sql
WITH RECURSIVE chain AS (
  SELECT id, name, manager_id, 1 AS depth, name::text AS path
  FROM emp WHERE manager_id IS NULL                 -- anchor: the root
  UNION ALL
  SELECT e.id, e.name, e.manager_id, c.depth + 1, c.path || ' > ' || e.name
  FROM emp e JOIN chain c ON e.manager_id = c.id    -- recursive step
)
SELECT depth, path FROM chain ORDER BY path;
```

```text
 depth | path
-------+-----------------------
     1 | Asha
     2 | Asha > Ben
     2 | Asha > Chen
     2 | Asha > Dev
     3 | Asha > Dev > Eli
     3 | Asha > Dev > Fay
```

(Casting `name::text` is PostgreSQL syntax; elsewhere use `CAST`.) Generating a series without a table: `WITH RECURSIVE n(x) AS (SELECT 1 UNION ALL SELECT x+1 FROM n WHERE x < 10) SELECT x FROM n;`

### Gaps and islands

```sql
-- ids present: 1,2,3,7,8,10  -> islands (1-3), (7-8), (10-10)
SELECT MIN(id) AS start_id, MAX(id) AS end_id
FROM (SELECT id, id - ROW_NUMBER() OVER (ORDER BY id) AS grp FROM nums) t
GROUP BY grp;
```

### Pivot with conditional aggregation

```sql
SELECT dept,
       COUNT(*) FILTER (WHERE salary >= 90) AS high_paid,   -- PostgreSQL; portable: SUM(CASE WHEN ... THEN 1 ELSE 0 END)
       COUNT(*) FILTER (WHERE salary <  90) AS others
FROM emp GROUP BY dept;
```

### Complexity

A window function sorts or hashes the partitions: roughly O(n log n) for the sort per query. An index matching `PARTITION BY ... ORDER BY ...` can let the engine skip the sort ([[indexing-structures]]). A recursive CTE costs O(rows reached x join cost per round), so index the join column (`manager_id`).

## Pitfalls

- **Filtering on a window function in `WHERE`.** Not allowed; wrap in a CTE/subquery (`QUALIFY` exists in Snowflake, BigQuery and DuckDB but not in PostgreSQL/MySQL).
- **`ROW_NUMBER` with non-deterministic ties.** Add a unique tiebreaker to `ORDER BY` or results change between runs.
- **Default frame surprises.** `LAST_VALUE` and `RANGE` frames with duplicate sort keys give "peer-inclusive" results; use `ROWS` for exact row-based running totals.
- **`RANK` vs `DENSE_RANK` for "nth highest".** `RANK` skips numbers after ties, so the 2nd highest might not exist as rank 2.
- **Infinite recursion on cyclic data.** Track a path or depth, use `UNION`, or `CYCLE` clause.
- **Assuming CTEs are always materialized or always inlined.** Behaviour is engine- and version-specific; check `EXPLAIN`.
- **Window over huge partitions** can spill to disk; filter early and partition on indexed columns.
- **`DISTINCT` with window functions** is applied after windowing; it does not dedupe the input rows.

> **Note:** Deleting duplicates with a self join or `ROW_NUMBER` can lock a large table for a long time. For big tables delete in batches, or build a clean copy and swap it in.

## Revision questions

<details>
<summary>What is the difference between GROUP BY and a window function?</summary>

`GROUP BY` collapses each group to one row; a window function keeps every input row and adds a value computed over a window of related rows (partition, order, frame). Window functions are evaluated after `GROUP BY`/`HAVING` and before `DISTINCT`/`ORDER BY`, so they cannot appear in `WHERE`.

</details>

<details>
<summary>Compare ROW_NUMBER, RANK and DENSE_RANK.</summary>

`ROW_NUMBER` gives each row a unique sequence number even among ties; `RANK` gives ties the same rank and skips following numbers (1,1,3); `DENSE_RANK` gives ties the same rank without gaps (1,1,2). Use `DENSE_RANK` for "nth highest distinct value".

</details>

<details>
<summary>Write a query for the second highest salary.</summary>

Use `SELECT DISTINCT salary FROM (SELECT salary, DENSE_RANK() OVER (ORDER BY salary DESC) d FROM emp) t WHERE d = 2`, or `SELECT (SELECT DISTINCT salary FROM emp ORDER BY salary DESC LIMIT 1 OFFSET 1)` which returns NULL when there is no second value.

</details>

<details>
<summary>How do you remove duplicate rows but keep one?</summary>

Number rows per duplicate key with `ROW_NUMBER() OVER (PARTITION BY key ORDER BY id)` and delete those with `rn > 1`; then add a unique constraint so it cannot recur. Run it in a transaction and verify counts first.

</details>

<details>
<summary>How does a recursive CTE execute, and how do you stop infinite loops?</summary>

The anchor query produces the initial rows; the recursive part is repeatedly evaluated against the rows from the previous iteration, appending results until an iteration yields no rows. On cyclic data, carry a depth or visited-path, use `UNION` to discard repeats, use PostgreSQL's `CYCLE` clause, or cap the recursion depth.

</details>

<details>
<summary>How do you compute a running total, and what is the frame clause for?</summary>

`SUM(x) OVER (ORDER BY day ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW)`. The frame defines which rows relative to the current one are aggregated; with `ORDER BY` and no frame the default is `RANGE ... UNBOUNDED PRECEDING AND CURRENT ROW`, which treats rows with equal sort keys as a group.

</details>

## Related

- [[sql-fundamentals]] for evaluation order, GROUP BY and NULL semantics
- [[sql-joins]] for self joins and correlated subqueries that windows often replace
- [[views-procedures-triggers]] for packaging queries as views and functions
- [[query-processing]] for how window and recursive operators are executed
- [[indexing-structures]] for indexes that avoid sorts for PARTITION BY/ORDER BY
- [[backend/sql-indexes-queries]] for reading EXPLAIN output
- [[dbms-interview-questions]] for more query drills
