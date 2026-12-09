---
title: "SQL for data science"
summary: "Analytical SQL from zero: SELECT, joins, GROUP BY and HAVING, the logical order a query runs in, CTEs and window functions, and pulling results into pandas."
parent: python-for-data
order: 30
level: beginner
tags: [sql]
updated: 2026-12-09
sources:
  - https://www.postgresql.org/docs/current/tutorial-sql.html
  - https://www.postgresql.org/docs/current/tutorial-window.html
  - https://www.postgresql.org/docs/current/functions-window.html
  - https://www.postgresql.org/docs/current/queries-with.html
  - https://www.sqlite.org/windowfunctions.html
  - https://docs.python.org/3/library/sqlite3.html
  - https://pandas.pydata.org/docs/reference/api/pandas.read_sql_query.html
---

## TL;DR

Most company data lives in relational databases, and **SQL** is how you ask questions of it. For analysis you need five ideas: filter rows (`WHERE`), combine tables (`JOIN`), summarise groups (`GROUP BY` + `HAVING`), break big queries into readable steps (**CTEs**, `WITH`), and compute "per-row but aware of neighbours" values like running totals and rankings (**window functions**, `OVER`). Do the heavy filtering and aggregation in the database, then pull the smaller result into pandas.

## Explained simply

### The problem, before any jargon

Most of the data you will analyse at a company does not arrive as a CSV file. It sits in a database: millions of orders, customers, clicks, payments, spread across many tables. You cannot open it in a spreadsheet, and pulling all of it into Python would be slow or would simply run out of memory.

**SQL** (Structured Query Language) is the language you use to ask a database a question, such as "revenue per country last month" or "each customer's biggest order". The database does the heavy work next to the data and sends back only the small answer. Analysts use SQL to cut the data down to what they need, then continue in pandas.

### The picture to keep in your head

Think of a filing cabinet with one drawer per kind of thing.

- Each drawer is a **table**. The "customers" drawer holds one card per customer; the "orders" drawer holds one slip per order. Each card or slip is a **row**, and the labelled fields on it (name, country, amount) are **columns**.
- Every customer card has a unique number, `customer_id`. A unique identifying column like this is a **primary key**. Every order slip also has a `customer_id` written on it, pointing back to its customer. A column that points at another table's key is a **foreign key**.
- `WHERE` is pulling out only the slips you care about.
- `JOIN` is stapling each order slip to the matching customer card, using the shared `customer_id`.
- `GROUP BY` is sorting the stapled bundles into piles (one per country, say) and writing one summary line per pile with an **aggregate** such as `SUM`, `COUNT` or `AVG`. `HAVING` throws away whole piles that do not meet a condition.
- A **CTE** (common table expression, written `WITH name AS (...)`) is a sticky note: you write an intermediate result on it, name it, and use it in the next step.
- A **window function** is walking down one customer's slips in date order and writing a running total in the margin of each. Every slip stays; each just gains a number.

One more word: `NULL` means "missing or unknown". It is not zero and not blank text, and it behaves strangely in comparisons, so you test for it with `IS NULL`.

### The order a query really runs in

You write a query in this order: `SELECT`, `FROM`, `JOIN`, `WHERE`, `GROUP BY`, `HAVING`, `ORDER BY`, `LIMIT`. The database works through it in a different order:

1. `FROM` and `JOIN`: get the drawers and staple slips together.
2. `WHERE`: keep only the rows you want.
3. `GROUP BY`: sort into piles.
4. `HAVING`: drop piles you do not want.
5. `SELECT` (and window functions): decide which columns and summaries to show.
6. `ORDER BY`, then `LIMIT`: sort and cut the list.

This single fact explains most beginner errors. `WHERE` runs before the piles exist, so it cannot test a total like `SUM(amount)`. `HAVING` runs after, so it can.

### Step by step: UK customers who spent more than 250

The topic's data has four customers (Ana and Dee in PT, Ben and Cy in UK) and eight orders.

```sql
SELECT c.name, SUM(o.amount) AS revenue
FROM customers c
JOIN orders o ON o.customer_id = c.customer_id
WHERE c.country = 'UK'
GROUP BY c.customer_id, c.name
HAVING SUM(o.amount) > 250;
```

Follow the running order:

1. **FROM and JOIN.** Each of the 8 orders is stapled to its customer. Dee has no orders, so with a plain (inner) join she does not appear at all.
2. **WHERE country = 'UK'.** Ana's 3 orders are dropped. 5 rows remain: Ben's 80, 60, 90 and Cy's 200, 150.
3. **GROUP BY customer.** Two piles: Ben (3 rows) and Cy (2 rows).
4. **SUM per pile.** Ben: 80 + 60 + 90 = 230. Cy: 200 + 150 = 350.
5. **HAVING SUM > 250.** Ben's pile (230) is thrown away. Cy's (350) stays.
6. **SELECT.** The result is one row: `Cy, 350.0`.

If you had written `WHERE SUM(o.amount) > 250`, the database would reject it, because at step 2 there are no piles yet to sum.

### Joins and the missing customer

There are a few kinds of join, and the difference is what happens to rows with no partner. An **inner join** keeps only matched rows, so Dee vanishes. A **left join** keeps every row of the left table and fills the missing side with `NULL`, so Dee appears with empty order columns. That is how you list "all customers, including those who never ordered".

A classic trap follows. After a left join, `COUNT(*)` counts Dee's single row of `NULL`s as 1, while `COUNT(o.order_id)` skips `NULL`s and correctly gives 0. And a `WHERE` condition on the right-hand table (say `WHERE o.amount > 50`) throws away Dee's `NULL` row, quietly turning your left join back into an inner join.

### Window functions in one example

`GROUP BY` squashes many rows into one. A window function keeps every row and adds a value computed from related rows. `SUM(amount) OVER (PARTITION BY customer_id ORDER BY order_date)` means: split the rows by customer (**partition**), line up each customer's orders by date, and give each row the total so far.

| Ana's order | Amount | Running total |
| --- | --- | --- |
| 5 January | 120 | 120 |
| 20 January | 45 | 165 |
| 28 February | 30 | 195 |

The same pattern gives ranks (`RANK()`), the previous row's value (`LAG`), and moving averages. Because window functions are computed at step 5, you cannot filter on them in the same query's `WHERE`; put the query in a CTE and filter outside.

### How you will use this

- Pull data for an analysis: filter and aggregate in SQL, then load the small result with `pd.read_sql_query`.
- "Per group" questions (revenue per country, orders per month): `GROUP BY`, with `HAVING` for conditions on the totals.
- "Including those with none" questions: a left join, counting a column rather than `*`.
- Running totals, month-over-month change, "top item per group": window functions, usually inside a CTE.
- Long analyses: chain CTEs so the query reads like a list of named steps.
- Any value typed by a user goes in as a query parameter, never pasted into the SQL text, to prevent SQL injection.

## Core idea

### Tables, rows, keys

A **relational database** stores data in **tables**. Each table has named **columns** with fixed types and any number of **rows**. A **primary key** is a column whose value uniquely identifies a row (like `customer_id`). A **foreign key** is a column in another table that points at that primary key (like `orders.customer_id`). Keys are how tables relate to each other.

```mermaid
erDiagram
  CUSTOMERS ||--o{ ORDERS : places
  CUSTOMERS {
    int customer_id PK
    text name
    text country
  }
  ORDERS {
    int order_id PK
    int customer_id FK
    date order_date
    real amount
  }
```

Read the diagram as "one customer places zero or more orders". The examples below use exactly these two tables.

**SQL** (Structured Query Language) is **declarative**: you describe the result you want, and the database's **query planner** decides how to compute it. The core syntax is standard across PostgreSQL, MySQL, SQLite, BigQuery, Snowflake and DuckDB; date functions and a few details vary by dialect.

### The shape of a query, and the order it really runs in

You write clauses in this order: `SELECT ... FROM ... JOIN ... WHERE ... GROUP BY ... HAVING ... ORDER BY ... LIMIT`. But the database evaluates them **logically** in a different order. Knowing that order explains most beginner errors.

```mermaid
flowchart LR
  A["FROM + JOIN"] --> B[WHERE]
  B --> C["GROUP BY"]
  C --> D[HAVING]
  D --> E["SELECT + window functions"]
  E --> F[DISTINCT]
  F --> G["ORDER BY"]
  G --> H[LIMIT]
```

Consequences:

- `WHERE` runs before grouping, so it filters **rows** and cannot use aggregates like `SUM(amount)`.
- `HAVING` runs after grouping, so it filters **groups** and can use aggregates.
- Column aliases defined in `SELECT` usually cannot be used in `WHERE` (it runs earlier), but can be used in `ORDER BY` (it runs later).
- Window functions are computed after `WHERE`/`GROUP BY`, so you cannot filter on them in the same query's `WHERE`. Wrap the query in a CTE and filter outside.

### Joins

A **join** combines rows of two tables where a condition matches, usually key equality.

| Join | Keeps | Typical use |
| --- | --- | --- |
| `INNER JOIN` | only rows with a match on both sides | orders with known customers |
| `LEFT JOIN` | every row of the left table; unmatched right columns are `NULL` | all customers, including those with no orders |
| `RIGHT JOIN` | mirror of LEFT | rarely used; swap table order instead |
| `FULL OUTER JOIN` | every row from both sides | reconciling two sources |
| `CROSS JOIN` | every combination | building a date x product grid |

`NULL` means "unknown or missing". It is not zero and not an empty string. Any comparison with `NULL` (even `NULL = NULL`) gives unknown, which `WHERE` treats as false. Test with `IS NULL` / `IS NOT NULL`, and replace with `COALESCE(x, 0)`.

A classic trap: putting a condition on the right table in `WHERE` after a `LEFT JOIN` (for example `WHERE o.amount > 50`) throws away the `NULL` rows and silently turns it into an inner join. Put such conditions in the `ON` clause instead if you want to keep unmatched rows.

### Aggregation

An **aggregate function** turns many rows into one value: `COUNT`, `SUM`, `AVG`, `MIN`, `MAX`. With `GROUP BY`, you get one output row per group. Rules:

- Every column in `SELECT` must either be in `GROUP BY` or be inside an aggregate.
- `COUNT(*)` counts rows; `COUNT(col)` counts non-NULL values of `col`; `COUNT(DISTINCT col)` counts unique non-NULL values.
- Aggregates ignore `NULL`s (except `COUNT(*)`), so `AVG` is the average of known values.

### CTEs: naming intermediate steps

A **Common Table Expression** (CTE) is a named sub-query written with `WITH name AS (...)`. You can chain several, each reading from the previous. CTEs make a long query read like a pipeline of small steps, much like method chaining in pandas. A **subquery** (a query nested in parentheses inside another) does the same job but gets hard to read when nested deeply.

### Window functions

An aggregate with `GROUP BY` collapses rows. A **window function** computes a value over a set of related rows (the **window**) but keeps every row. The syntax is `function(...) OVER (PARTITION BY ... ORDER BY ... frame)`.

- `PARTITION BY` splits rows into independent groups (like `GROUP BY`, but without collapsing).
- `ORDER BY` inside `OVER` sets the order within each partition.
- The **frame** (e.g. `ROWS BETWEEN 6 PRECEDING AND CURRENT ROW`) limits which rows around the current one are used, for moving averages.

| Function | Gives |
| --- | --- |
| `ROW_NUMBER()` | 1, 2, 3... within the partition, no ties |
| `RANK()` / `DENSE_RANK()` | rank with ties; `RANK` leaves gaps (1, 1, 3), `DENSE_RANK` does not (1, 1, 2) |
| `LAG(col)` / `LEAD(col)` | value from the previous / next row |
| `SUM(col) OVER (...)` | running or partitioned total |
| `AVG(col) OVER (... ROWS ...)` | moving average |
| `NTILE(n)` | bucket number 1..n (quartiles, deciles) |

One detail: when an aggregate window has `ORDER BY` but no explicit frame, the default frame is "from the start of the partition up to the current row (including ties)". That is what makes `SUM(...) OVER (ORDER BY date)` a running total.

## Example

The examples run on any modern database. Outputs below were produced with SQLite 3.53 (window functions need SQLite 3.25+). First, the data:

```sql
CREATE TABLE customers (customer_id INTEGER PRIMARY KEY, name TEXT, country TEXT);
CREATE TABLE orders (order_id INTEGER PRIMARY KEY, customer_id INTEGER,
                     order_date TEXT, amount REAL);

INSERT INTO customers VALUES (1,'Ana','PT'), (2,'Ben','UK'), (3,'Cy','UK'), (4,'Dee','PT');
INSERT INTO orders VALUES
 (101,1,'2026-01-05',120.0), (102,2,'2026-01-09',80.0), (103,1,'2026-01-20',45.0),
 (104,3,'2026-02-02',200.0), (105,2,'2026-02-14',60.0), (106,1,'2026-02-28',30.0),
 (107,3,'2026-03-03',150.0), (108,2,'2026-03-19',90.0);
```

### 1. Simple: join and aggregate

Revenue per customer, including Dee who has never ordered.

```sql
SELECT c.name,
       COUNT(o.order_id)          AS n_orders,   -- counts non-NULL ids, so Dee gets 0
       COALESCE(SUM(o.amount), 0) AS revenue     -- SUM of nothing is NULL; replace with 0
FROM customers c
LEFT JOIN orders o ON o.customer_id = c.customer_id
GROUP BY c.customer_id, c.name
ORDER BY revenue DESC;
```

```text
name  n_orders  revenue
Cy    2         350.0
Ben   3         230.0
Ana   3         195.0
Dee   0         0.0
```

If you used `COUNT(*)` instead, Dee would show 1, because the `LEFT JOIN` produces one row for her (with `NULL` order columns).

### 2. Typical: window functions per customer

Running total, order number and change from the previous order, for each customer.

```sql
SELECT order_id, customer_id, order_date, amount,
       SUM(amount)  OVER w AS running_total,
       ROW_NUMBER() OVER w AS nth_order,
       amount - LAG(amount) OVER w AS diff_prev   -- NULL for the first order
FROM orders
WINDOW w AS (PARTITION BY customer_id ORDER BY order_date)  -- named window, reused 3 times
ORDER BY customer_id, order_date;
```

```text
order_id  customer_id  order_date  amount  running_total  nth_order  diff_prev
101       1            2026-01-05  120.0   120.0          1          NULL
103       1            2026-01-20  45.0    165.0          2          -75.0
106       1            2026-02-28  30.0    195.0          3          -15.0
102       2            2026-01-09  80.0    80.0           1          NULL
105       2            2026-02-14  60.0    140.0          2          -20.0
108       2            2026-03-19  90.0    230.0          3          30.0
104       3            2026-02-02  200.0   200.0          1          NULL
107       3            2026-03-03  150.0   350.0          2          -50.0
```

Every order row survived; each gained three computed columns. `WINDOW w AS (...)` is standard SQL supported by PostgreSQL, SQLite and MySQL 8; on other engines repeat the `OVER (...)` clause.

### 3. Real-world: month-over-month growth and "top order per country", from Python

A typical analyst workflow: write the SQL as CTE steps, run it from Python, get a DataFrame.

```python
import sqlite3
import pandas as pd

con = sqlite3.connect("shop.db")   # assumes the tables above were created in this file

growth_sql = """
WITH monthly AS (                          -- step 1: revenue per month
  SELECT strftime('%Y-%m', order_date) AS month,   -- SQLite; PostgreSQL: date_trunc('month', order_date)
         SUM(amount) AS revenue
  FROM orders
  GROUP BY month
),
with_prev AS (                             -- step 2: attach previous month's revenue
  SELECT month, revenue,
         LAG(revenue) OVER (ORDER BY month) AS prev_revenue
  FROM monthly
)
SELECT month, revenue, prev_revenue,
       ROUND(100.0 * (revenue - prev_revenue) / prev_revenue, 1) AS pct_change
FROM with_prev
ORDER BY month;
"""

top_sql = """
WITH ranked AS (
  SELECT c.country, c.name, o.amount,
         RANK() OVER (PARTITION BY c.country ORDER BY o.amount DESC) AS rnk
  FROM orders o JOIN customers c USING (customer_id)
)
SELECT country, name, amount FROM ranked WHERE rnk = 1;   -- filter on the window result outside
"""

print(pd.read_sql_query(growth_sql, con))
print(pd.read_sql_query(top_sql, con))
```

```text
     month  revenue  prev_revenue  pct_change
0  2026-01    245.0           NaN         NaN
1  2026-02    290.0         245.0        18.4
2  2026-03    240.0         290.0       -17.2
   country name  amount
0       PT  Ana   120.0
1       UK   Cy   200.0
```

`100.0 *` forces decimal division: in many databases `integer / integer` truncates (5 / 2 = 2). For PostgreSQL, MySQL or a warehouse, swap `sqlite3.connect` for a SQLAlchemy engine and pass it to `read_sql_query`. Always use **parameters** (`params=`) for user-supplied values instead of formatting them into the SQL string, which prevents SQL injection.

## Pitfalls

- **Filtering aggregates in `WHERE`.** `WHERE SUM(amount) > 100` is an error. Use `HAVING` for conditions on groups.
- **Turning a LEFT JOIN into an INNER JOIN by accident.** A `WHERE` condition on the right table removes the unmatched `NULL` rows. Move it into `ON`, or allow `IS NULL` explicitly.
- **Fan-out from joining two one-to-many tables.** Joining customers to orders *and* to support tickets multiplies rows (orders x tickets per customer), inflating sums. Aggregate each child table in its own CTE first, then join the summaries.
- **`= NULL` instead of `IS NULL`.** `WHERE country = NULL` returns nothing, ever. Use `IS NULL`.
- **Integer division.** `SUM(a) / COUNT(*)` can truncate to an integer in PostgreSQL and SQLite. Multiply by `1.0` or `CAST(... AS REAL)`.
- **Non-deterministic "top N".** `ROW_NUMBER()` with ties, or `LIMIT` without `ORDER BY`, can return different rows on each run. Add a tie-breaker column to `ORDER BY`.
- **`SELECT *` on huge tables.** Pulling a billion rows into pandas will exhaust memory. Select only the columns you need, filter and aggregate in SQL, and add `LIMIT` while exploring.
- **Building SQL with f-strings from user input.** This allows SQL injection. Use query parameters.

> **Note:** Memorise the logical order: FROM/JOIN, WHERE, GROUP BY, HAVING, SELECT (and window functions), ORDER BY, LIMIT. It tells you where each kind of filter must go.

## Revision questions

<details>
<summary>What is the difference between `WHERE` and `HAVING`?</summary>

`WHERE` filters individual rows before grouping and cannot use aggregates. `HAVING` filters groups after `GROUP BY` and can use aggregates such as `COUNT(*) > 5`.

</details>

<details>
<summary>How does a window function differ from `GROUP BY`?</summary>

`GROUP BY` collapses each group into one output row. A window function computes a value over a group (partition) of related rows but returns every input row, adding the result as a column.

</details>

<details>
<summary>Why might `COUNT(*)` and `COUNT(o.order_id)` give different results after a LEFT JOIN?</summary>

For a customer with no orders, the LEFT JOIN creates one row with `NULL` order columns. `COUNT(*)` counts that row (1) while `COUNT(o.order_id)` ignores the `NULL` (0).

</details>

<details>
<summary>What would happen if you tried `WHERE RANK() OVER (...) = 1` directly?</summary>

It fails, because window functions are evaluated after `WHERE`. Compute the rank in a CTE or subquery and filter on it in the outer query.

</details>

<details>
<summary>Why use CTEs instead of nested subqueries?</summary>

They name each step and read top to bottom, so long analyses are easier to write, debug and review. In modern engines they usually perform the same as the equivalent subquery.

</details>

<details>
<summary>Practical: write a query for a 3-order moving average of `amount` per customer, ordered by date.</summary>

```sql
SELECT customer_id, order_date, amount,
       AVG(amount) OVER (PARTITION BY customer_id ORDER BY order_date
                         ROWS BETWEEN 2 PRECEDING AND CURRENT ROW) AS moving_avg_3
FROM orders;
```

</details>

## Related

- [[pandas-dataframes]]
- [[data-wrangling]]
- [[eda]]
- [[big-data-spark]]
- [[backend/sql-indexes-queries]]
- [[backend/databases-relational]]
