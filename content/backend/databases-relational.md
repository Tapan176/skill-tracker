---
title: "Relational databases"
summary: "How relational databases store data in tables linked by keys: schemas and data types, primary and foreign keys, constraints, joins, normalisation, and transactions with ACID guarantees, using PostgreSQL."
parent: null
order: 30
level: beginner
tags: [database]
updated: 2026-12-09
sources:
  - https://www.postgresql.org/docs/current/tutorial.html
  - https://www.postgresql.org/docs/current/ddl-constraints.html
  - https://www.postgresql.org/docs/current/datatype.html
  - https://www.postgresql.org/docs/current/queries-table-expressions.html
  - https://www.postgresql.org/docs/current/tutorial-transactions.html
  - https://www.postgresql.org/docs/current/wal-intro.html
---

## TL;DR

A **relational database** stores data in **tables** (rows and columns) with a fixed **schema**, links tables through **keys**, and lets you ask questions in **SQL**. **Constraints** (primary key, foreign key, unique, not null, check) make the database reject bad data for you. **Normalisation** means storing each fact once and joining tables to combine them. **Transactions** group several changes into one all-or-nothing unit with **ACID** guarantees. PostgreSQL is the go-to open-source choice and the one used here.

## Explained simply

### The problem, before any jargon

Most applications need to remember things: customers, products, orders, payments. The obvious first attempt is one big spreadsheet with a row per order line:

| order_id | customer_email | customer_name | product | price |
| --- | --- | --- | --- | --- |
| 1 | asha@example.com | Asha | Mug | 12.50 |
| 1 | asha@example.com | Asha | Pen | 1.99 |
| 2 | asha@example.com | Asha | Notebook | 6.00 |

It works until it does not. Asha's name is written three times; rename her in one row and forget the others, and the data contradicts itself. You cannot add a customer who has not ordered yet. Delete her last order and she disappears completely. Nothing stops someone typing a negative quantity or an order for a customer who does not exist. And if the server crashes halfway through "create the order, then reduce the stock", you are left with half a sale.

A **relational database** fixes all of this. It splits data into several linked tables, enforces rules on every write, and groups related changes so they happen completely or not at all.

### The picture to keep in your head

Think of a well-run office filing system.

- Each **table** is a filing cabinet for one kind of thing: customers, products, orders.
- Each **row** is one card in that cabinet (one customer). Each **column** is a printed box on the card ("Name", "Email") with a fixed **data type**, such as text, whole number or timestamp. The set of cabinets, boxes and types is the **schema**.
- Every card has a unique number stamped in the corner that never changes: the **primary key**.
- An order card does not copy Asha's details. It just says "customer #1". That reference is a **foreign key**, and the clerk refuses to file an order for "customer #99" if no such card exists.
- The office rules ("every card needs an email", "no two cards with the same email", "quantity must be above zero") are **constraints**. The clerk checks them on every card, no matter who hands it in.
- The house rule "write each fact on exactly one card" is **normalisation**. To see an order together with the customer's name, the clerk pulls both cards and lays them side by side. That combining step is a **join**.
- A clerk handling one sale gathers every card change on a tray first. Only when the whole tray is right do they file it all (**commit**). If anything is wrong, they tip the tray out and the cabinets look exactly as before (**rollback**). The tray is a **transaction**.

You talk to the clerk in **SQL**, a language where you describe *what* you want ("total spent per customer on paid orders") and the database decides *how* to fetch it. The examples on this page use **PostgreSQL**, a popular open-source relational database.

### Step by step: from one spreadsheet to linked tables

Take the spreadsheet above and apply "each fact once".

1. **Customers get their own table.** `customers(id, email, name)`. Asha is one row: `1, asha@example.com, Asha`. Renaming her now touches exactly one row.
2. **Products get their own table.** `products(id, name, price_cents, stock)`. Prices are stored as whole cents (1250 for 12.50), because decimal fractions in floating point are not exact.
3. **Orders point to customers.** `orders(id, customer_id, status)`. Order 1 stores `customer_id = 1` instead of copying the email and name.
4. **Order lines link orders and products.** One order has many products and one product appears in many orders, so a **junction table** `order_items(order_id, product_id, quantity, unit_price_cents)` holds one row per pair. Its primary key is both columns together, a **composite key**.
5. **One deliberate copy.** `unit_price_cents` copies the product's price at the moment of purchase, so an old order does not change when the catalogue price changes later. Copying on purpose like this is **denormalisation**.

To get the original spreadsheet view back, you join the four tables on their keys. Asha's paid order 1 is 2 mugs at 12.50 plus 5 pens at 1.99: 25.00 + 9.95 = 34.95.

### Step by step: a sale that fails safely

The `products` table has a rule: `CHECK (stock >= 0)`. Notebook stock is 3. Ben places two orders.

1. `BEGIN` opens a transaction.
2. Insert a new order for Ben, insert an order line for 2 notebooks, and reduce stock by 2: 3 − 2 = 1. No rule is broken.
3. `COMMIT`. All three changes become permanent together.
4. `BEGIN` again. Ben now wants 5 notebooks.
5. Insert a new order and an order line. So far so good.
6. Reduce stock by 5: 1 − 5 = −4. The check rule rejects it with an error.
7. The transaction is now marked failed. `COMMIT` turns into `ROLLBACK`, which throws away the order and the order line from step 5 as well.

| Moment | Notebook stock | Ben's orders |
| --- | --- | --- |
| Start | 3 | 1 |
| After first COMMIT | 1 | 2 |
| After failed attempt | 1 | 2 |

No half-finished order is left behind. One side effect: the order ID used by the failed attempt is not reused, so gaps in ID numbers are normal.

### The four promises, called ACID

- **Atomicity**: all of a transaction happens or none of it does, as in the failed sale.
- **Consistency**: constraints hold after every commit; stock never goes negative.
- **Isolation**: other users do not see your half-finished tray while you work on it.
- **Durability**: once `COMMIT` returns, the change survives a crash, because PostgreSQL first writes it to an append-only log on disk (the **write-ahead log**).

### Why rules belong in the database

Application code can check "does this email already exist?" before inserting, but two servers can run that check at the same instant, both see "no", and both insert. A `UNIQUE` constraint in the database stops the second insert every time. Treat checks in your app as friendly error messages, and constraints as the real guarantee.

### How you will use this

- Start almost any backend with a relational database when data has clear relationships and correctness matters (money, stock, bookings).
- Give every table a primary key, usually an auto-generated number.
- Link tables with foreign keys instead of copying data; copy only on purpose (like price at purchase).
- Write `NOT NULL`, `UNIQUE` and `CHECK` rules into the schema.
- Use `JOIN` to combine tables, and `LEFT JOIN ... WHERE ... IS NULL` to find rows with no partner (products never sold).
- Wrap multi-step changes in `BEGIN ... COMMIT`, keep them short, and expect `ROLLBACK` on any error.
- Store money as integer cents or exact decimals, and timestamps with time zones (`timestamptz`).

## Core idea

### Tables, rows, columns and schemas

A **database** is an organised collection of data managed by a **DBMS** (database management system), the server software you talk to, such as **PostgreSQL**, MySQL, SQL Server or SQLite. A **relational** DBMS organises data as **relations**, which everyone calls **tables**:

- A **row** (also **record** or **tuple**) is one item: one customer.
- A **column** (also **attribute**) is one property every row has, with a **data type**: `email text`.
- The **schema** is the definition of all tables, columns, types and constraints. In PostgreSQL, "schema" also names a namespace inside a database (the default is `public`), so the word has two meanings.

You talk to it with **SQL** (Structured Query Language), split by purpose:

| Part | Purpose | Statements |
| --- | --- | --- |
| DDL (data definition) | Define structure | `CREATE TABLE`, `ALTER TABLE`, `DROP TABLE` |
| DML (data manipulation) | Read and change rows | `SELECT`, `INSERT`, `UPDATE`, `DELETE` |
| TCL (transaction control) | Group changes | `BEGIN`, `COMMIT`, `ROLLBACK` |
| DCL (access control) | Permissions | `GRANT`, `REVOKE` |

SQL is **declarative**: you describe *what* you want and the database's **query planner** decides *how* to fetch it.

### Common PostgreSQL data types

| Type | Use for | Note |
| --- | --- | --- |
| `bigint` | IDs, counts | 64-bit integer; `integer` is 32-bit |
| `numeric(12,2)` | Money, exact decimals | Exact; never use `float` for money (or store integer cents) |
| `text` / `varchar(n)` | Strings | In PostgreSQL `text` is as fast as `varchar` |
| `boolean` | True/false | |
| `timestamptz` | Points in time | Stores an absolute instant (converted to UTC); prefer over `timestamp` |
| `date` | Calendar days | |
| `uuid` | Opaque public IDs | |
| `jsonb` | Semi-structured extras | Binary JSON, indexable; do not hide core fields in it |

### Keys and relationships

- A **primary key (PK)** uniquely identifies each row and can never be null. It can be a **surrogate key** (a generated number or UUID with no business meaning) or a **natural key** (an existing unique value such as an ISO country code). Surrogate keys are the usual choice because business values change.
- A **foreign key (FK)** is a column whose values must match a primary key in another table. `orders.customer_id REFERENCES customers(id)` guarantees every order belongs to a real customer. This is **referential integrity**.
- A **composite key** uses several columns together, such as `(order_id, product_id)`.

Relationships come in three shapes:

| Relationship | Example | How to model it |
| --- | --- | --- |
| One-to-one | user and user_settings | FK with a `UNIQUE` constraint, or just more columns |
| One-to-many | customer has many orders | FK on the "many" side (`orders.customer_id`) |
| Many-to-many | orders contain many products; products appear in many orders | A **junction table** (`order_items`) with two FKs |

```mermaid
erDiagram
    CUSTOMERS ||--o{ ORDERS : places
    ORDERS ||--|{ ORDER_ITEMS : contains
    PRODUCTS ||--o{ ORDER_ITEMS : "appears in"
    CUSTOMERS {
        bigint id PK
        text email UK
        text name
    }
    ORDERS {
        bigint id PK
        bigint customer_id FK
        text status
    }
    ORDER_ITEMS {
        bigint order_id PK
        bigint product_id PK
        int quantity
        int unit_price_cents
    }
    PRODUCTS {
        bigint id PK
        text name
        int price_cents
        int stock
    }
```

### Constraints: let the database guard your data

A **constraint** is a rule the database enforces on every write, whatever application or script does the writing.

| Constraint | Rule |
| --- | --- |
| `NOT NULL` | Value is required |
| `UNIQUE` | No two rows share this value (for example email) |
| `PRIMARY KEY` | `UNIQUE` + `NOT NULL`, one per table |
| `FOREIGN KEY ... REFERENCES` | Value must exist in the other table; `ON DELETE CASCADE` / `RESTRICT` / `SET NULL` decide what happens when the parent is deleted |
| `CHECK (expr)` | Any boolean rule, such as `quantity > 0` |
| `DEFAULT` | Value used when none is given (not a constraint strictly, but defined alongside) |

Application validation is good for friendly error messages, but only constraints are guaranteed: two app servers racing to insert the same email will both pass an "email exists?" check, while a `UNIQUE` constraint stops the second.

### Joins: combining tables

A **join** combines rows from two tables based on a condition, usually FK = PK.

| Join | Returns |
| --- | --- |
| `INNER JOIN` (or `JOIN`) | Only rows with a match on both sides |
| `LEFT JOIN` | All rows from the left table, with nulls where there is no match on the right |
| `RIGHT JOIN` | Mirror of left join (rarely used) |
| `FULL JOIN` | All rows from both sides |
| `CROSS JOIN` | Every combination (rarely what you want) |

`GROUP BY` collapses rows into groups so **aggregate functions** (`count`, `sum`, `avg`, `min`, `max`) can summarise them; `HAVING` filters groups after aggregation, while `WHERE` filters rows before it.

### Normalisation: store each fact once

**Normalisation** is organising tables to remove **redundancy** (the same fact stored in several places), which causes **anomalies**: update one copy and forget another, and the data contradicts itself.

Imagine one big spreadsheet-like table:

| order_id | customer_email | customer_name | product | price |
| --- | --- | --- | --- | --- |
| 1 | asha@example.com | Asha | Mug | 12.50 |
| 1 | asha@example.com | Asha | Pen | 1.99 |
| 2 | asha@example.com | Asha | Notebook | 6.00 |

Asha's name is stored three times. Renaming her means updating three rows (**update anomaly**), you cannot record a customer with no orders (**insertion anomaly**), and deleting her last order deletes the customer (**deletion anomaly**).

The **normal forms** are progressive rules:

- **1NF** (first normal form): every column holds a single value (no lists like `"Mug, Pen"`), and rows are identifiable by a key.
- **2NF**: in a table with a composite key, every non-key column depends on the *whole* key, not part of it. (In `order_items(order_id, product_id, product_name)`, `product_name` depends only on `product_id`, so it belongs in `products`.)
- **3NF**: non-key columns depend only on the key, not on other non-key columns. (`orders(customer_id, customer_email)` breaks it: email depends on the customer, not the order.)

A good shortcut: *every non-key column should describe the key, the whole key, and nothing but the key*. Splitting the table above into `customers`, `orders`, `products` and `order_items` reaches 3NF.

**Denormalisation** is deliberately duplicating data for read speed or history. Note `order_items.unit_price_cents` in our schema: it copies the product price at purchase time, because the order must not change when the catalogue price changes later. That is a conscious design choice, not an accident.

### Transactions and ACID

A **transaction** is a group of statements that succeed or fail as a unit. You start one with `BEGIN`, make changes, then `COMMIT` (make them permanent) or `ROLLBACK` (undo them all). If any statement fails, PostgreSQL marks the transaction as aborted, and it can only be rolled back. Without `BEGIN`, each statement runs in its own transaction (**autocommit**).

**ACID** names four guarantees:

| Letter | Guarantee | Meaning in practice | How PostgreSQL does it |
| --- | --- | --- | --- |
| **Atomicity** | All or nothing | A failed transfer never debits without crediting | Rollback discards the transaction's changes |
| **Consistency** | Rules always hold | Constraints are valid at every commit | Constraints checked on each statement (or at commit if `DEFERRABLE`) |
| **Isolation** | Concurrent transactions do not trip over each other | Others do not see your half-finished work | **MVCC** snapshots and locks; levels are covered in [[transactions-isolation]] |
| **Durability** | Committed means saved | A crash right after `COMMIT` loses nothing | **Write-ahead log (WAL)** flushed to disk before commit returns |

**MVCC** (multi-version concurrency control) means updates create new row versions instead of overwriting in place, so readers see a consistent snapshot without blocking writers. The **WAL** is an append-only log of every change, written and flushed before the commit is acknowledged; after a crash, PostgreSQL replays it.

```mermaid
stateDiagram-v2
    [*] --> Active: BEGIN
    Active --> Active: INSERT, UPDATE, DELETE
    Active --> Committed: COMMIT
    Active --> Failed: statement error
    Failed --> RolledBack: ROLLBACK or COMMIT
    Active --> RolledBack: ROLLBACK
    Committed --> [*]
    RolledBack --> [*]
```

### When relational is the right default

Pick a relational database when data has clear relationships, you need correctness (money, inventory, bookings), and you will ask questions you cannot predict yet (SQL can join and aggregate anything). Most backends start here, and PostgreSQL also handles JSON documents, full-text search and geospatial data well. See [[nosql]] for when other models fit better.

## Example

Run PostgreSQL locally with Docker and open a SQL prompt. These examples were tested on PostgreSQL 16 and behave the same on newer versions.

```bash
docker run --name pg -e POSTGRES_PASSWORD=secret -p 5432:5432 -d postgres:17
docker exec -it pg psql -U postgres -c 'CREATE DATABASE shop'
docker exec -it pg psql -U postgres -d shop     # interactive prompt: paste the SQL below
```

### 1. Create a normalised schema and watch constraints reject bad data

```sql
CREATE TABLE customers (
    id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,  -- auto-numbered surrogate key
    email      text NOT NULL UNIQUE,
    name       text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE products (
    id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name        text NOT NULL,
    price_cents integer NOT NULL CHECK (price_cents >= 0),     -- money as integer cents
    stock       integer NOT NULL DEFAULT 0 CHECK (stock >= 0)  -- can never go negative
);
CREATE TABLE orders (
    id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    customer_id bigint NOT NULL REFERENCES customers(id),      -- foreign key
    status      text NOT NULL DEFAULT 'new'
                CHECK (status IN ('new','paid','shipped','cancelled')),
    created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE order_items (                                      -- junction table (many-to-many)
    order_id    bigint  NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    product_id  bigint  NOT NULL REFERENCES products(id),
    quantity    integer NOT NULL CHECK (quantity > 0),
    unit_price_cents integer NOT NULL,                          -- price at time of purchase
    PRIMARY KEY (order_id, product_id)                          -- composite key
);

INSERT INTO customers (email, name) VALUES
  ('asha@example.com', 'Asha'), ('ben@example.com', 'Ben');
INSERT INTO products (name, price_cents, stock) VALUES
  ('Mug', 1250, 10), ('Notebook', 600, 3), ('Pen', 199, 100), ('Stapler', 899, 5);
INSERT INTO orders (customer_id, status) VALUES (1, 'paid'), (1, 'new'), (2, 'paid');
INSERT INTO order_items VALUES
  (1, 1, 2, 1250), (1, 3, 5, 199),
  (2, 2, 1, 600),
  (3, 1, 1, 1250), (3, 2, 3, 600);

-- Now try three bad writes:
INSERT INTO customers (email, name) VALUES ('asha@example.com', 'Asha again');
INSERT INTO orders (customer_id) VALUES (99);
INSERT INTO order_items VALUES (2, 3, 0, 199);
```

Expected output for the three bad writes:

```text
ERROR:  duplicate key value violates unique constraint "customers_email_key"
DETAIL:  Key (email)=(asha@example.com) already exists.
ERROR:  insert or update on table "orders" violates foreign key constraint "orders_customer_id_fkey"
DETAIL:  Key (customer_id)=(99) is not present in table "customers".
ERROR:  new row for relation "order_items" violates check constraint "order_items_quantity_check"
DETAIL:  Failing row contains (2, 3, 0, 199).
```

None of those rows were stored. Your application can catch these errors (PostgreSQL error codes `23505` unique violation, `23503` foreign key violation, `23514` check violation) and turn them into `409` or `422` responses.

### 2. Join and aggregate: answer business questions

How much has each customer spent on paid orders, and which products have never been sold?

```sql
SELECT c.name,
       count(DISTINCT o.id)                                    AS orders,
       round(sum(oi.quantity * oi.unit_price_cents) / 100.0, 2) AS total_spent
FROM customers c
JOIN orders o       ON o.customer_id = c.id        -- inner join: customers with orders
JOIN order_items oi ON oi.order_id   = o.id
WHERE o.status = 'paid'                            -- filter rows before grouping
GROUP BY c.name
ORDER BY total_spent DESC;

SELECT p.name
FROM products p
LEFT JOIN order_items oi ON oi.product_id = p.id   -- keep products with no match
WHERE oi.product_id IS NULL;                       -- ...and keep only those
```

Expected output:

```text
 name | orders | total_spent
------+--------+-------------
 Asha |      1 |       34.95
 Ben  |      1 |       30.50
(2 rows)

  name
---------
 Stapler
(1 row)
```

Asha's paid order 1 is 2 x 12.50 + 5 x 1.99 = 34.95; her order 2 is `new`, so it is excluded. The `LEFT JOIN ... IS NULL` pattern (an **anti-join**) finds rows with no partner.

### 3. A transaction: placing an order is all or nothing

Placing an order touches three tables. If stock is insufficient, nothing at all should change.

```sql
-- Ben buys 2 notebooks (3 in stock)
BEGIN;
INSERT INTO orders (customer_id) VALUES (2) RETURNING id;
INSERT INTO order_items (order_id, product_id, quantity, unit_price_cents)
SELECT currval('orders_id_seq'), id, 2, price_cents      -- currval: id just generated in this session
FROM products WHERE name = 'Notebook';
UPDATE products SET stock = stock - 2 WHERE name = 'Notebook';
COMMIT;
SELECT name, stock FROM products WHERE name = 'Notebook';

-- Ben tries to buy 5 more, but only 1 is left
BEGIN;
INSERT INTO orders (customer_id) VALUES (2) RETURNING id;
INSERT INTO order_items (order_id, product_id, quantity, unit_price_cents)
SELECT currval('orders_id_seq'), id, 5, price_cents FROM products WHERE name = 'Notebook';
UPDATE products SET stock = stock - 5 WHERE name = 'Notebook';  -- violates CHECK (stock >= 0)
COMMIT;                                                         -- turns into ROLLBACK
SELECT name, stock FROM products WHERE name = 'Notebook';
SELECT count(*) AS orders_for_ben FROM orders WHERE customer_id = 2;
```

Expected output (trimmed to the interesting lines):

```text
 id
----
  5
COMMIT
   name   | stock
----------+-------
 Notebook |     1

 id
----
  6
ERROR:  new row for relation "products" violates check constraint "products_stock_check"
DETAIL:  Failing row contains (2, Notebook, 600, -4).
ROLLBACK
   name   | stock
----------+-------
 Notebook |     1

 orders_for_ben
----------------
              2
```

The failed transaction's order row and order item vanished with the rollback: Ben still has only his original order plus the successful one. Notice the IDs: the first new order got `5`, not `4`, because the rejected `customer_id = 99` insert in example 1 had already used `4`. Sequences never roll back, so **gaps in IDs are normal**; never rely on IDs being consecutive.

## Pitfalls

- **Validating only in application code.** Race conditions and scripts bypass app checks. Declare `NOT NULL`, `UNIQUE`, `CHECK` and foreign keys in the schema, and treat app validation as a friendlier first layer.
- **Storing money as floating point.** `0.1 + 0.2` is not `0.3` in binary floats. Use `numeric(12,2)` or integer cents.
- **Using `timestamp` without time zone for events.** It stores wall-clock time with no zone, so data from different servers or daylight-saving changes becomes ambiguous. Use `timestamptz`.
- **Stuffing lists into one column.** `tags = 'red,blue,green'` breaks 1NF and makes searching and joining painful. Use a separate table (or a PostgreSQL array or `jsonb` only when you understand the trade-off).
- **Copying data that should be referenced.** Repeating a customer's email on every order leads to contradictions. Reference by foreign key, and denormalise only deliberately (like price at purchase time).
- **Forgetting the transaction.** Multi-step changes outside `BEGIN ... COMMIT` can leave half-done work after an error or crash. Wrap related writes in one transaction, and keep transactions short.
- **Missing indexes on foreign keys.** PostgreSQL indexes primary keys and unique columns automatically, but not foreign key columns. Joins and cascading deletes on `orders.customer_id` get slow without one (see [[sql-indexes-queries]]).
- **`SELECT *` in application code.** It fetches columns you do not need and breaks when columns are added. Name the columns.

> **Note:** The database is the last line of defence for data correctness. Put the rules that must always be true into the schema as constraints, and group multi-step changes into transactions.

## Revision questions

<details>
<summary>What is the difference between a primary key and a foreign key?</summary>

A primary key uniquely identifies each row in its own table and cannot be null. A foreign key is a column in another table whose values must match an existing primary (or unique) key, enforcing referential integrity between the tables.

</details>

<details>
<summary>How do you model a many-to-many relationship, such as students and courses?</summary>

With a junction table, for example `enrolments(student_id, course_id)`, holding a foreign key to each side and usually a composite primary key on both columns. Extra facts about the relationship, such as the grade, go in that table.

</details>

<details>
<summary>Why is normalisation useful, and when would you deliberately denormalise?</summary>

It stores each fact once, preventing update, insertion and deletion anomalies. You denormalise when you need a historical snapshot (price at purchase time) or when measured read performance requires precomputed or duplicated data, accepting the cost of keeping copies in sync.

</details>

<details>
<summary>Explain each letter of ACID with a bank transfer example.</summary>

Atomicity: the debit and the credit both happen or neither does. Consistency: rules such as "balance never negative" hold after the commit. Isolation: another transaction never sees money that has left one account but not arrived in the other. Durability: once the transfer is committed, a power cut does not undo it.

</details>

<details>
<summary>What would happen if two app servers both checked "does this email exist?" and then inserted the same new email, with no UNIQUE constraint?</summary>

Both checks could run before either insert, so both would see "no" and both would insert, creating duplicate accounts. With a `UNIQUE` constraint the second insert fails with a unique violation, which the app can turn into a "email already registered" error.

</details>

<details>
<summary>Practical: write a query listing each product with the total quantity sold, including products that never sold (showing 0).</summary>

```sql
SELECT p.name, coalesce(sum(oi.quantity), 0) AS sold
FROM products p
LEFT JOIN order_items oi ON oi.product_id = p.id
GROUP BY p.name
ORDER BY sold DESC;
```

The `LEFT JOIN` keeps unsold products, and `coalesce` turns their null sum into 0.

</details>

## Related

- [[sql-indexes-queries]]
- [[transactions-isolation]]
- [[nosql]]
- [[orm-migrations]]
- [[golang/databases-go]]
- [[data-science/sql-for-data-science]]
