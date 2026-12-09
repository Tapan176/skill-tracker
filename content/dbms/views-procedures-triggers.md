---
title: "Views, stored procedures and triggers"
summary: "Server-side database objects: views and materialized views, functions versus procedures, and triggers (BEFORE/AFTER, row/statement). What each is good for, how updatable views work, and the trade-offs against application code."
parent: sql-fundamentals
order: 30
level: intermediate
tags: [dbms, sql, views, triggers]
updated: 2026-12-09
sources:
  - https://www.postgresql.org/docs/current/sql-createview.html
  - https://www.postgresql.org/docs/current/sql-creatematerializedview.html
  - https://www.postgresql.org/docs/current/plpgsql.html
  - https://www.postgresql.org/docs/current/trigger-definition.html
  - https://dev.mysql.com/doc/refman/8.4/en/triggers.html
  - https://www.sqlite.org/lang_createtrigger.html
---

## TL;DR

A **view** is a saved query that behaves like a table; a **materialized view** stores the query's result and must be refreshed. **Functions** compute and return values; **stored procedures** are callable routines that can run multiple statements and, in some engines, control transactions. A **trigger** runs automatically on `INSERT`/`UPDATE`/`DELETE`. They move logic next to the data (security, consistency, fewer round trips) but hide behaviour, complicate testing and tie you to one DBMS.

## Core idea

### Views

A **view** is a named `SELECT` stored in the catalog. It stores no data (except materialized views); each time you query it, the DBMS substitutes the definition into your query (view expansion, see [[query-processing]]), so the optimizer sees through it.

```sql
CREATE VIEW active_customer AS
SELECT id, name, email FROM customer WHERE deleted_at IS NULL;
```

Uses:

- **Simplification**: hide a five-table join behind one name.
- **Security**: expose selected columns/rows and `GRANT` access to the view but not the base table (this is the external schema of the three-schema architecture from [[dbms-introduction]]).
- **Logical data independence**: keep an old shape stable while the underlying tables change.
- **Consistency**: one definition of "active customer" or "revenue".

**Updatable views.** A simple view over one table (no `DISTINCT`, aggregates, `GROUP BY`, set operators, window functions) is automatically updatable in PostgreSQL, MySQL and SQLite (SQLite needs `INSTEAD OF` triggers). `WITH CHECK OPTION` rejects inserts or updates through the view that would make the row disappear from the view (for example setting `deleted_at` to a non-NULL value). Views over joins or aggregates need `INSTEAD OF` triggers (or PostgreSQL rules) to be writable.

**Security caveats.** A view defined by owner A runs with A's privileges in PostgreSQL by default, which lets users read data they cannot reach directly; since PostgreSQL 15 you can set `security_invoker = true` to evaluate with the caller's privileges (important together with row-level security). MySQL has `SQL SECURITY DEFINER | INVOKER`. Views are not a substitute for row-level security when a leak would be serious, and a clever predicate or function in the user's query can leak hidden rows unless the view is created with `security_barrier` (PostgreSQL).

### Materialized views

A **materialized view** physically stores the query result, so reads are fast but the data is **stale** until refreshed.

| | View | Materialized view |
| --- | --- | --- |
| Stores data | No | Yes |
| Freshness | Always current | As of the last refresh |
| Read cost | Runs the query each time | Reads stored rows; can be indexed |
| Write cost | None | Refresh cost |
| Support | All engines | PostgreSQL, Oracle, SQL Server (indexed views), Snowflake, BigQuery; **not native in MySQL or SQLite** (emulate with a table + scheduled job) |

PostgreSQL: `REFRESH MATERIALIZED VIEW name;` locks reads during the refresh; `REFRESH MATERIALIZED VIEW CONCURRENTLY name;` allows reads but requires a unique index. PostgreSQL has no automatic incremental maintenance (extensions such as pg_ivm add it); Oracle and SQL Server can maintain theirs automatically. Typical use: dashboards, aggregates over millions of rows, refreshed every few minutes or nightly (see [[oltp-olap]]).

### Stored functions and procedures

Server-side routines written in SQL or a procedural extension: **PL/pgSQL** (PostgreSQL), **PL/SQL** (Oracle), **T-SQL** (SQL Server), MySQL's stored program language. PostgreSQL also supports Python, Perl and others via extensions.

| | Function | Procedure |
| --- | --- | --- |
| Called with | inside SQL: `SELECT f(x)`, `WHERE f(x) > 1` | `CALL proc(args)` |
| Returns | a value or a table | nothing (maybe `OUT` parameters) |
| Transaction control | no (runs inside the caller's transaction) | yes in PostgreSQL 11+ (`COMMIT`/`ROLLBACK` inside, when not called from an existing transaction block), also MySQL/SQL Server/Oracle |
| Typical use | calculations, reusable expressions | multi-step business operations, batch jobs |

Properties: **volatility** (`IMMUTABLE`, `STABLE`, `VOLATILE` in PostgreSQL) tells the optimizer whether it may cache results or use the function in an index; **parameters** (`IN`, `OUT`); **exception handling** blocks; **security** (`SECURITY DEFINER` runs with the owner's privileges; set `search_path` explicitly to avoid hijacking).

Advantages: fewer network round trips for chatty multi-statement work, centralised logic shared by all clients, precompiled plans, tighter permissions (grant `EXECUTE` but no table access). Disadvantages: harder to version, test, debug and review than application code; different language per vendor (lock-in); logic scattered between app and database; scaling CPU-heavy logic on the database, which is the hardest tier to scale.

### Triggers

A **trigger** is a routine the DBMS runs automatically when a specified event happens on a table.

Dimensions:

- **Event**: `INSERT`, `UPDATE [OF cols]`, `DELETE` (and `TRUNCATE` in PostgreSQL).
- **Timing**: `BEFORE` (can modify the row or cancel the operation), `AFTER` (sees the final state; used for auditing and propagation), `INSTEAD OF` (on views).
- **Granularity**: `FOR EACH ROW` (once per affected row, with `NEW` and `OLD` row values) or `FOR EACH STATEMENT` (once per statement). MySQL supports only row-level triggers. PostgreSQL statement triggers can see transition tables (`REFERENCING NEW TABLE AS ...`).
- **Condition**: `WHEN (OLD.status IS DISTINCT FROM NEW.status)` avoids needless firing.

```mermaid
sequenceDiagram
  participant App
  participant DB as DBMS
  participant T as Trigger
  App->>DB: UPDATE account SET balance = 50
  DB->>T: BEFORE UPDATE row trigger
  T-->>DB: validated row
  DB->>DB: apply change and constraints
  DB->>T: AFTER UPDATE row trigger
  T->>DB: insert audit record
  DB-->>App: 1 row updated
```

Good uses: **audit logs**, maintaining `updated_at`, enforcing rules that `CHECK` cannot (cross-row or cross-table invariants), keeping a denormalized summary column in sync (see [[denormalization]]), making complex views writable. Poor uses: core business workflows, calling external services (network in a transaction), anything an ordinary constraint can do.

Behavioural subtleties:

- Triggers run **inside the transaction** of the statement that fired them; an error rolls back the whole statement.
- **Cascading** triggers (a trigger's `INSERT` fires other triggers) can create hidden chains or loops; PostgreSQL limits via `pg_trigger_depth()` checks you write yourself.
- Bulk loads fire row triggers once per row and are much slower; `ALTER TABLE ... DISABLE TRIGGER` exists for maintenance.
- Trigger ordering is by name in PostgreSQL (alphabetical) and explicit (`FOLLOWS`/`PRECEDES`) in MySQL 5.7+.
- Constraint triggers can be deferred in PostgreSQL.
- Triggers do not fire for changes made by `COPY` in some engines or when disabled; do not treat them as a security boundary.

### Choosing between app code and database objects

| Need | Prefer |
| --- | --- |
| Uniqueness, FK, simple value rules | Constraints ([[keys-and-constraints]]) |
| Always-needed invariants across writers | Constraints, then triggers |
| Reuse of a complex read | View |
| Expensive aggregate read many times | Materialized view or summary table |
| Audit trail of every change | Trigger (or logical decoding / CDC) |
| Business workflow with external calls | Application layer |
| Bulk transformation near the data | Procedure or set-based SQL |

### Trigger types compared

Combining timing and granularity gives the practical trigger types.

| Type | Fires | Sees | Typical use |
| --- | --- | --- | --- |
| `BEFORE ... FOR EACH ROW` | before each row is written | `NEW` (modifiable), `OLD` | Normalise or validate values, set `updated_at`, veto with an error |
| `AFTER ... FOR EACH ROW` | after each row is written | final `NEW`, `OLD` | Audit log, update a summary table |
| `BEFORE ... FOR EACH STATEMENT` | once, before the statement | no rows | Permission or maintenance-window checks |
| `AFTER ... FOR EACH STATEMENT` | once, after the statement | transition tables (PostgreSQL) | Bulk-efficient auditing, refresh flags |
| `INSTEAD OF` (row, on views) | replaces the operation | `NEW`, `OLD` | Make a join view writable |
| DDL / event triggers | on `CREATE`, `ALTER`, `DROP` | command info | Schema audit (PostgreSQL event triggers, SQL Server DDL triggers) |
| Constraint triggers | at end of statement or transaction | row | Deferred cross-row rules (PostgreSQL) |

Similarly, routines come in kinds: **scalar** functions return one value, **table-valued / set-returning** functions return rows (usable in `FROM`), **aggregate** functions fold many rows (custom `SUM`-like), and **procedures** are called with `CALL`.

## Explained simply

A **view** is a window in a wall of filing cabinets: you see a curated part of the data, and every time you look through it, you see the cabinets as they are now. A **materialized view** is a photograph of that window: quick to look at, but it shows the cabinets as they were when the photo was taken, so you retake it regularly.

A **stored procedure** is a recipe pinned up in the kitchen (database): "to place an order: check stock, reserve items, create the invoice". Anyone can follow it with one instruction, and the steps happen next to the ingredients. A **trigger** is a motion-sensor light: you did not ask for it, but whenever someone opens the stock cupboard, it logs who and when. Convenient, but if you forget it exists, you wonder why the light came on.

## Example

### A view with a check option (PostgreSQL)

```sql
CREATE TABLE customer (id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
                       name text NOT NULL, email text, deleted_at timestamptz);

CREATE VIEW active_customer WITH (security_invoker = true) AS
SELECT id, name, email FROM customer WHERE deleted_at IS NULL
WITH CHECK OPTION;

INSERT INTO active_customer (name, email) VALUES ('Asha', 'asha@example.com');   -- OK, writes through
UPDATE active_customer SET name = 'Asha K' WHERE id = 1;                         -- OK
```

`WITH CHECK OPTION` also rejects an update through the view that would make the row invisible to it (the view does not expose `deleted_at`, so soft deletion must go through the base table).

### A materialized view

```sql
CREATE MATERIALIZED VIEW daily_revenue AS
SELECT date_trunc('day', placed_at) AS day, SUM(total) AS revenue
FROM orders GROUP BY 1;

CREATE UNIQUE INDEX ON daily_revenue (day);          -- required for CONCURRENTLY
REFRESH MATERIALIZED VIEW CONCURRENTLY daily_revenue;
```

Run the refresh from a scheduler such as `pg_cron` or an external job. Readers see the old snapshot until the refresh commits.

### A function and a procedure (PL/pgSQL)

```sql
CREATE FUNCTION order_total(p_order bigint) RETURNS numeric
LANGUAGE sql STABLE AS $$
  SELECT COALESCE(SUM(qty * unit_price), 0) FROM order_item WHERE order_id = p_order;
$$;

SELECT id, order_total(id) FROM orders WHERE customer_id = 7;   -- usable inside queries

CREATE PROCEDURE transfer(p_from int, p_to int, p_amount numeric)
LANGUAGE plpgsql AS $$
BEGIN
  IF p_amount <= 0 THEN RAISE EXCEPTION 'amount must be positive'; END IF;
  UPDATE account SET balance = balance - p_amount WHERE id = p_from AND balance >= p_amount;
  IF NOT FOUND THEN RAISE EXCEPTION 'insufficient funds or missing account %', p_from; END IF;
  UPDATE account SET balance = balance + p_amount WHERE id = p_to;
END;
$$;

CALL transfer(1, 2, 25.00);   -- atomic: any exception rolls back both updates
```

### An audit trigger

```sql
CREATE TABLE account (id int PRIMARY KEY, balance numeric NOT NULL CHECK (balance >= 0));
CREATE TABLE account_audit (
  at timestamptz DEFAULT now(), account_id int, old_balance numeric, new_balance numeric
);

CREATE FUNCTION log_balance_change() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO account_audit (account_id, old_balance, new_balance)
  VALUES (OLD.id, OLD.balance, NEW.balance);
  RETURN NEW;                                   -- AFTER row triggers ignore the return value
END;
$$;

CREATE TRIGGER account_audit_trg
AFTER UPDATE OF balance ON account
FOR EACH ROW
WHEN (OLD.balance IS DISTINCT FROM NEW.balance)
EXECUTE FUNCTION log_balance_change();

UPDATE account SET balance = 80 WHERE id = 1;   -- suppose it was 100
SELECT account_id, old_balance, new_balance FROM account_audit;
```

```text
 account_id | old_balance | new_balance
------------+-------------+-------------
          1 |         100 |          80
```

A `BEFORE UPDATE` trigger that sets `NEW.updated_at := now(); RETURN NEW;` is the other common pattern. MySQL syntax differs (`CREATE TRIGGER ... FOR EACH ROW BEGIN ... END`, `DELIMITER` in the client); SQLite triggers use the same ideas with `NEW`/`OLD` and no function wrapper.

## Pitfalls

- **Assuming a view is faster.** A plain view is just a stored query; it adds no performance. Only materialized views (or indexed views in SQL Server) store results.
- **Stale materialized views.** No refresh schedule means silent wrong dashboards. Monitor the last refresh time.
- **Views stacked on views** make plans hard to read and slow to plan; keep nesting shallow.
- **`SELECT *` in a view** is expanded at creation time in PostgreSQL; adding columns later does not appear in the view.
- **Security-definer surprises.** A definer-rights view or function can bypass permissions or row-level security; set `security_invoker` and a fixed `search_path`.
- **Hidden trigger side effects.** Developers wonder why an `UPDATE` is slow or why another table changed. Document triggers and keep them small.
- **Recursive or cascading triggers** that loop or deadlock. Avoid triggers that update the same table's other rows.
- **Heavy logic in procedures** makes the database the CPU bottleneck and your deployment process two-headed (app release plus DB migration). See [[backend/orm-migrations]].
- **Row triggers on bulk loads** can make a million-row insert crawl; use statement-level triggers or disable them during the load.

> **Note:** Prefer declarative constraints over triggers whenever possible: they are optimized, visible in the schema and impossible to forget to enable. Reach for a trigger only when no constraint can express the rule.

## Revision questions

<details>
<summary>What is a view, and what is the difference between a view and a materialized view?</summary>

A view is a stored query evaluated each time it is used; it holds no data. A materialized view stores the result physically, so reads are fast and indexable but it can be stale until refreshed. Views give simplification and security; materialized views give performance for expensive queries.

</details>

<details>
<summary>When is a view updatable?</summary>

When it maps rows one-to-one to a single base table: no aggregates, `DISTINCT`, `GROUP BY`, set operations or window functions. Other views need `INSTEAD OF` triggers. `WITH CHECK OPTION` ensures changed rows still satisfy the view's `WHERE` clause.

</details>

<details>
<summary>Function vs stored procedure: what are the differences?</summary>

A function returns a value and can be used inside SQL expressions; it runs within the caller's transaction. A procedure is invoked with `CALL`, may return nothing or output parameters, and in most engines (PostgreSQL 11+) can commit or roll back inside itself. Procedures suit multi-step operations; functions suit reusable computations.

</details>

<details>
<summary>Explain trigger types and give two good and two bad use cases.</summary>

Triggers vary by event (insert, update, delete), timing (`BEFORE`, `AFTER`, `INSTEAD OF`) and granularity (row or statement). Good: auditing changes, maintaining `updated_at` or a derived summary. Bad: calling external services, replacing constraints, or encoding the main business workflow where its effects are invisible.

</details>

<details>
<summary>What are the pros and cons of putting logic in stored procedures?</summary>

Pros: fewer round trips, centralised logic across clients, permission control via `EXECUTE`, plans close to the data. Cons: vendor lock-in, harder testing, debugging and version control, scattered logic, and load on the hardest-to-scale tier (the database).

</details>

<details>
<summary>How do you keep a materialized view fresh without blocking readers in PostgreSQL?</summary>

Create a unique index on it and run `REFRESH MATERIALIZED VIEW CONCURRENTLY`, scheduled by `pg_cron` or an external job. It builds the new result alongside the old and applies the difference, so readers continue to see the old snapshot. It is slower than a plain refresh and PostgreSQL does not maintain it incrementally by itself.

</details>

## Related

- [[sql-fundamentals]] for the DDL/DML these objects build on
- [[advanced-sql]] for window functions and CTEs used inside views and functions
- [[dbms-introduction]] for the three-schema architecture that views implement
- [[keys-and-constraints]] for constraints that should replace triggers where possible
- [[denormalization]] for summary tables and materialized views as deliberate redundancy
- [[oltp-olap]] for materialized views in analytics
- [[backend/orm-migrations]] for versioning database objects with application code
