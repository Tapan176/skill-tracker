---
title: "Database normalization"
summary: "Designing tables so each fact is stored once: functional dependencies, update anomalies, a worked example from 1NF to BCNF, when to denormalise on purpose, and spotting the N+1 query problem."
parent: databases-relational
order: 50
level: intermediate
tags: [backend, database, sql, schema-design]
updated: 2026-12-08
sources:
  - https://www.postgresql.org/docs/current/ddl-constraints.html
  - https://www.postgresql.org/docs/current/queries-table-expressions.html
  - https://www.postgresql.org/docs/current/sql-createtable.html
  - https://learn.microsoft.com/en-us/office/troubleshoot/access/database-normalization-description
  - https://docs.djangoproject.com/en/stable/ref/models/querysets/#select-related
---

## TL;DR

**Normalization** is the process of organising tables so every fact is stored in exactly one place, which prevents the **anomalies** (inconsistent, missing or unremovable data) that come from duplication. You get there by finding **functional dependencies** and applying the normal forms 1NF, 2NF, 3NF and BCNF. Normalise by default, **denormalise** deliberately for read speed, and watch for the **N+1 query problem**, the most common way a well-designed schema still gets slow.

## Core idea

### The problem: one big table

Imagine a shop that keeps all orders in one spreadsheet-like table:

| order_id | customer_name | customer_email | product | unit_price | qty |
| --- | --- | --- | --- | --- | --- |
| 1 | Ada | ada@example.com | Keyboard | 50 | 1 |
| 1 | Ada | ada@example.com | Mouse | 20 | 2 |
| 2 | Ada | ada@example.com | Mouse | 20 | 1 |
| 3 | Linus | linus@example.com | Keyboard | 50 | 1 |

Ada's email appears three times and the keyboard price twice. This duplication causes three kinds of **anomaly**:

- **Update anomaly**: Ada changes her email. You must update every row; miss one and the database now holds two contradictory emails for one person.
- **Insert anomaly**: you cannot record a new product (`Monitor`, 150) until someone orders it, because the row needs an order.
- **Delete anomaly**: delete order 3 and you also lose the only record that Linus exists.

Normalization fixes this by splitting the table so each fact lives in one row of one table, linked by keys (see [[databases-relational]]).

### Keys and functional dependencies

- A **candidate key** is a minimal set of columns that uniquely identifies a row. The **primary key** is the candidate key you pick. A **composite key** has more than one column.
- An **attribute** is a column. A **prime attribute** belongs to some candidate key; a **non-prime attribute** does not.
- A **functional dependency (FD)** `A -> B` means: if two rows agree on `A`, they must agree on `B`. Read it as "A determines B". `customer_email -> customer_name` holds if emails are unique per customer. `product -> unit_price` holds if each product has one price.

Normal forms are rules about which FDs are allowed. Each form builds on the one before it.

```mermaid
flowchart TD
  U["Unnormalised<br/>repeating groups"] --> N1["1NF<br/>atomic values, a key"]
  N1 --> N2["2NF<br/>no partial dependency"]
  N2 --> N3["3NF<br/>no transitive dependency"]
  N3 --> B["BCNF<br/>every determinant is a key"]
```

### The normal forms

**1NF (first normal form).** Every column holds a single **atomic** (indivisible) value, there are no repeating groups such as `phone1, phone2, phone3` or a comma-separated `tags` column, and each row is uniquely identifiable by a key. Rows have no meaningful order.

**2NF (second normal form).** The table is in 1NF and no non-prime attribute depends on **part** of a composite key (no **partial dependency**). It only matters when the key has more than one column. If the key is `(order_id, product)` and `unit_price` depends only on `product`, that is a partial dependency; `unit_price` belongs in a `products` table.

**3NF (third normal form).** The table is in 2NF and no non-prime attribute depends on another non-prime attribute (no **transitive dependency**). If `order_id -> customer_email` and `customer_email -> customer_name`, then `customer_name` depends on the key only through `customer_email`; it belongs with the customer. A classic mnemonic: every non-key attribute must depend on "the key, the whole key, and nothing but the key".

**BCNF (Boyce-Codd normal form).** A stricter 3NF: for every non-trivial FD `X -> Y`, `X` must be a **superkey** (a set of columns that contains a candidate key). It differs from 3NF only when a table has overlapping candidate keys and a non-key column determines part of a key.

Higher forms exist (4NF deals with multi-valued dependencies, 5NF with join dependencies), but for application design 3NF or BCNF is the usual goal.

### Worked example: from a mess to BCNF

Start with a university course table. A student can take several courses, each course has one instructor and one room, and each instructor teaches exactly one course (so they are tied to it).

**Step 0, unnormalised.** One row per student with repeating groups:

| student_id | student_name | courses |
| --- | --- | --- |
| 1 | Ada | "DB101, NET201" |
| 2 | Linus | "DB101" |

`courses` holds several values, violating 1NF.

**Step 1, 1NF.** Make values atomic: one row per student-course pair, key `(student_id, course_id)`.

| student_id | course_id | student_name | course_title | instructor |
| --- | --- | --- | --- | --- |
| 1 | DB101 | Ada | Databases | Dr. Codd |
| 1 | NET201 | Ada | Networks | Dr. Cerf |
| 2 | DB101 | Linus | Databases | Dr. Codd |

FDs: `student_id -> student_name`, `course_id -> course_title, instructor`.

**Step 2, 2NF.** `student_name` depends only on `student_id` and `course_title` and `instructor` only on `course_id`: partial dependencies on the composite key. Split:

- `students(student_id PK, student_name)`
- `courses(course_id PK, course_title, instructor)`
- `enrollments(student_id, course_id, PK(student_id, course_id))`

**Step 3, 3NF.** Suppose `courses` also stores `instructor_office`. Then `course_id -> instructor -> instructor_office` is a transitive dependency. Split out `instructors(instructor_id PK, name, office)` and give `courses` an `instructor_id` foreign key.

**Step 4, BCNF.** Consider a different table, `teaching(student_id, instructor, course_id)`, where a student takes a course with one instructor per course, and each instructor teaches only one course. Candidate keys: `(student_id, course_id)` and `(student_id, instructor)`. The FD `instructor -> course_id` exists, but `instructor` is not a superkey, so the table is in 3NF (all attributes are prime) but **not** in BCNF. Fix by decomposing into `instructor_course(instructor PK, course_id)` and `student_instructor(student_id, instructor)`.

```mermaid
erDiagram
  STUDENTS ||--o{ ENROLLMENTS : takes
  COURSES ||--o{ ENROLLMENTS : has
  INSTRUCTORS ||--o{ COURSES : teaches
  STUDENTS {
    int student_id PK
    text student_name
  }
  COURSES {
    text course_id PK
    text course_title
    int instructor_id FK
  }
  INSTRUCTORS {
    int instructor_id PK
    text name
    text office
  }
  ENROLLMENTS {
    int student_id FK
    text course_id FK
  }
```

Be careful when decomposing: a good split is **lossless** (joining the pieces gives back exactly the original rows, no more, no fewer) and ideally **dependency-preserving** (each FD can still be enforced by a key or constraint in one table). BCNF decomposition is always lossless, but occasionally cannot preserve every FD, which is one reason 3NF is often the practical stopping point.

### When to denormalise

**Denormalisation** is deliberately adding redundancy to avoid joins or computation. Normalise first, measure, then denormalise where a real query needs it. Common cases:

- **Read-heavy reporting**: precomputed totals, **materialised views**, summary tables.
- **Snapshots of history**: an order line should store the `unit_price` *at the time of purchase*, not reference the current price. That is not a normalisation failure; it is a different fact (the price charged).
- **Counters** such as `comment_count` on a post to avoid `COUNT(*)` each time.
- **Embedding in document stores**: see [[nosql]], where denormalised documents are the norm.
- **Analytics warehouses** use wide **star schemas**, built for scans and aggregation rather than updates.

The cost is that you now own consistency: keep copies in sync with triggers, application code, or a periodic refresh, and accept that they may briefly lag. See [[transactions-isolation]] for keeping multi-row updates correct.

### The N+1 query problem

Normalised data lives in many tables, so a page needs related rows. The **N+1 query problem** happens when code runs 1 query to fetch a list of N parents, then N more queries, one per parent, to fetch each parent's children.

```mermaid
sequenceDiagram
  participant App
  participant DB
  App->>DB: SELECT * FROM posts LIMIT 100
  DB-->>App: 100 posts
  loop for each post
    App->>DB: SELECT * FROM comments WHERE post_id = ?
    DB-->>App: comments
  end
  Note over App,DB: 101 round trips instead of 1 or 2
```

Each query is fast, but 101 round trips add network latency and database load, and the damage grows with the list size. It is especially easy to cause with ORMs (see [[orm-migrations]]), where `post.comments` looks like a harmless attribute access (**lazy loading**) but secretly runs a query. Fixes:

- **Join**: fetch parents and children in one query (`JOIN`), then group in code. Watch for row multiplication with one-to-many joins.
- **Batch with `IN`** (eager loading with two queries): `SELECT ... WHERE post_id IN (1,2,...,100)`. Django's `prefetch_related`, Rails' `includes`, SQLAlchemy's `selectinload` and Prisma's `include` do this.
- **Aggregate in SQL**: use `json_agg` or `COUNT ... GROUP BY` for counts instead of loading rows.
- **DataLoader pattern** in GraphQL: collect keys within one tick and batch them (see [[graphql-grpc]]).

Detect it by logging queries per request (Django Debug Toolbar, `pg_stat_statements`, APM traces) and looking for the same statement repeated with different parameters. A good habit is a test that asserts the number of queries for an endpoint. Indexes on the foreign key column also matter; see [[sql-indexes-queries]].

## Explained simply

Think of a phone contact list. If you write Ada's number on a sticky note for every event she is invited to, changing her number means hunting down every note, and you will miss one. Normalization is keeping one contact card for Ada and writing only "see Ada's card" on the event notes. A foreign key is that "see card" pointer.

But there is a cost: to read an event note you must flip to the contact card. That is a join. Denormalisation means copying the number onto a few busy notes for speed, accepting that you must remember to update them too. And N+1 is the clumsy way of reading the notes: reading event 1, walking to the card index to look up the host, back to event 2, walking to the index again, 100 times, when you could have grabbed all the cards you needed in one trip.

## Example

All examples use PostgreSQL 15 or later; `psql` or any SQL client works. Python 3.10+ with `psycopg` 3 is used for the last one.

### 1. Normalising the shop table

```sql
-- the unnormalised table: duplication causes anomalies
CREATE TABLE orders_flat (
  order_id int, customer_name text, customer_email text,
  product text, unit_price numeric, qty int
);

-- normalised design (3NF): each fact stored once
CREATE TABLE customers (
  customer_id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name  text NOT NULL,
  email text NOT NULL UNIQUE               -- candidate key: email determines the customer
);
CREATE TABLE products (
  product_id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name  text NOT NULL UNIQUE,
  price numeric(10,2) NOT NULL CHECK (price >= 0)
);
CREATE TABLE orders (
  order_id    int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  customer_id int NOT NULL REFERENCES customers
);
CREATE TABLE order_items (
  order_id   int NOT NULL REFERENCES orders ON DELETE CASCADE,
  product_id int NOT NULL REFERENCES products,
  qty        int NOT NULL CHECK (qty > 0),
  unit_price numeric(10,2) NOT NULL,       -- deliberate snapshot of the price charged
  PRIMARY KEY (order_id, product_id)       -- composite key; no partial dependency on it
);

INSERT INTO customers (name, email) VALUES ('Ada','ada@example.com'), ('Linus','linus@example.com');
INSERT INTO products (name, price) VALUES ('Keyboard',50), ('Mouse',20), ('Monitor',150);  -- insert anomaly gone
INSERT INTO orders (customer_id) VALUES (1), (1), (2);
INSERT INTO order_items VALUES (1,1,1,50), (1,2,2,20), (2,2,1,20), (3,1,1,50);

UPDATE customers SET email = 'ada@new.example' WHERE name = 'Ada';  -- update anomaly gone: one row changes
```

Reconstruct the original wide view with joins:

```sql
SELECT o.order_id, c.name, c.email, p.name AS product, i.unit_price, i.qty
FROM order_items i
JOIN orders o USING (order_id)
JOIN customers c USING (customer_id)
JOIN products p USING (product_id)
ORDER BY o.order_id, p.name;
```

Expected output:

```text
 order_id | name  |      email        | product  | unit_price | qty
----------+-------+-------------------+----------+------------+-----
        1 | Ada   | ada@new.example   | Keyboard |      50.00 |   1
        1 | Ada   | ada@new.example   | Mouse    |      20.00 |   2
        2 | Ada   | ada@new.example   | Mouse    |      20.00 |   1
        3 | Linus | linus@example.com | Keyboard |      50.00 |   1
```

### 2. Finding a functional dependency violation with SQL

You can test whether `A -> B` holds in existing data: it fails when one `A` has more than one `B`.

```sql
-- does product determine unit_price in the old flat data?
SELECT product, count(DISTINCT unit_price) AS prices
FROM orders_flat
GROUP BY product
HAVING count(DISTINCT unit_price) > 1;   -- any rows returned = the dependency is violated
```

Expected output on clean data: `(0 rows)`. If it returns rows, the same product has been stored with conflicting prices: a symptom of an update anomaly in the making. Note a query can only disprove an FD on current data; an FD is a rule about meaning, so you decide it from the business rules.

### 3. Seeing and fixing N+1 from Python

```python
# n_plus_one.py  (pip install "psycopg[binary]")
import psycopg

conn = psycopg.connect("dbname=shop")           # adjust the connection string
queries = 0

def q(sql, params=None):
    global queries
    queries += 1                                 # count every round trip
    return conn.execute(sql, params).fetchall()

# BAD: 1 query for customers, then 1 per customer for their orders
queries = 0
for cid, name in q("SELECT customer_id, name FROM customers"):
    orders = q("SELECT order_id FROM orders WHERE customer_id = %s", (cid,))
print("N+1 style queries:", queries)

# GOOD: one query with a join, grouped in SQL
queries = 0
rows = q("""
  SELECT c.name, array_agg(o.order_id ORDER BY o.order_id) AS order_ids
  FROM customers c LEFT JOIN orders o USING (customer_id)
  GROUP BY c.customer_id, c.name
""")
print("joined queries:", queries, rows)
```

Expected output with the sample data above (2 customers):

```text
N+1 style queries: 3
joined queries: 1 [('Ada', [1, 2]), ('Linus', [3])]
```

With 2 customers the difference is tiny; with 10,000 customers the first version makes 10,001 round trips.

## Pitfalls

- **Normalising blindly to the highest form.** Over-splitting makes queries need many joins. Stop at 3NF or BCNF unless you have a specific reason, and denormalise only after measuring.
- **Confusing denormalisation with bad design.** Storing the price charged on an order line is correct, because it is a historical fact. Ask "is this the same fact stored twice, or a different fact?"
- **Comma-separated or JSON lists in a column for relational data.** It breaks 1NF and makes filtering and constraints hard. Use a child table or a junction table for many-to-many links. JSONB is fine for genuinely schemaless attributes.
- **Missing foreign keys and indexes.** Normalised schemas depend on joins. Declare `REFERENCES` constraints, and index foreign key columns used in joins (PostgreSQL does not do this automatically).
- **Using natural keys that change.** Emails and names change; use a surrogate key (`identity` column or UUID) as the primary key and keep natural identifiers as `UNIQUE` columns.
- **Leaving N+1 queries to production.** ORMs hide them. Log query counts in development, add query-count tests, and use eager loading (`select_related`, `prefetch_related`, `includes`) deliberately.
- **Denormalising without a sync plan.** Duplicates drift apart. Decide up front how copies are refreshed (trigger, job, view) and how you detect drift.

> **Note:** Normal forms depend on the functional dependencies that are true in your business, not on the data you happen to have today. Two customers with different names can still never share an email in your domain; write that rule as a `UNIQUE` constraint so the database enforces it.

## Revision questions

<details>
<summary>What are update, insert and delete anomalies? Give an example of each.</summary>

They are problems caused by redundancy. An update anomaly: changing a customer's email in one of three rows leaves inconsistent data. An insert anomaly: you cannot store a product that has no order yet. A delete anomaly: deleting the last order of a customer also erases the only record of that customer.

</details>

<details>
<summary>Explain 1NF, 2NF and 3NF in one sentence each.</summary>

1NF: every column is atomic and rows are uniquely identified. 2NF: in 1NF and no non-key column depends on only part of a composite key. 3NF: in 2NF and no non-key column depends on another non-key column, so every non-key attribute depends on the key, the whole key and nothing but the key.

</details>

<details>
<summary>How does BCNF differ from 3NF?</summary>

BCNF requires every determinant of a non-trivial functional dependency to be a superkey. 3NF allows a dependency whose right side is a prime attribute, so a table with overlapping candidate keys can be in 3NF but not BCNF. Decomposing to BCNF is lossless but may not preserve all dependencies.

</details>

<details>
<summary>When is it reasonable to denormalise, and what do you take on when you do?</summary>

When measured read performance needs it, for example reporting tables, counters, materialised views, or snapshots such as the price at purchase. You take on responsibility for keeping the redundant copies consistent through triggers, application logic or scheduled refreshes, and for tolerating short periods where they differ.

</details>

<details>
<summary>What is the N+1 query problem and how would you fix it?</summary>

It is running one query for a list of N parent rows and then one extra query per parent for related data, giving N+1 round trips. Fix it with a join, or by batching the child lookup using `WHERE parent_id IN (...)` through the ORM's eager loading (`prefetch_related`, `includes`, `selectinload`), or by aggregating in SQL.

</details>

<details>
<summary>How can a query help you check whether a functional dependency holds in your data?</summary>

Group by the determinant and count distinct values of the dependent column; any group with more than one distinct value violates the dependency. This can only disprove an FD on current data, since the real rule comes from the business domain.

</details>

## Related

- [[databases-relational]] for tables, keys, constraints and joins
- [[sql-indexes-queries]] for indexing foreign keys and reading query plans
- [[orm-migrations]] for lazy vs eager loading in ORMs and evolving schemas
- [[transactions-isolation]] for keeping denormalised copies consistent
- [[database-scaling]] for what to do when one database is no longer enough
- [[nosql]] for document models that denormalise by design
- [[graphql-grpc]] for the DataLoader batching pattern
