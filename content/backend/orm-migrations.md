---
title: "ORMs and migrations"
summary: "How code talks to a relational database: raw SQL, query builders and ORMs, plus how to change a live schema safely with versioned migrations and the expand-and-contract pattern."
parent: databases-relational
order: 40
level: intermediate
tags: [database]
updated: 2026-12-09
sources:
  - https://docs.sqlalchemy.org/en/20/orm/quickstart.html
  - https://alembic.sqlalchemy.org/en/latest/tutorial.html
  - https://www.prisma.io/docs/orm/prisma-migrate
  - https://www.postgresql.org/docs/current/sql-altertable.html
  - https://www.postgresql.org/docs/current/sql-createindex.html#SQL-CREATEINDEX-CONCURRENTLY
---

## TL;DR

Your application code needs to read and write rows in a relational database. You can write **raw SQL**, use a **query builder** that assembles SQL from function calls, or use an **ORM** that maps tables to classes. Whatever you pick, the database **schema** (tables, columns, indexes) changes over time, and those changes should live in versioned **migration** files that run in order, are reviewed like code, and are written so they never lock or break a running production system.

## Explained simply

### The problem, before any jargon

Most applications keep their data in a relational database: data lives in **tables**, each table has **columns** (name, email, price) and **rows** (one per user, one per order). Your program, though, thinks in objects: a `User` that holds a list of `Order` objects. Every time the program saves or loads something, somebody has to translate between "rows in tables" and "objects in code". Writing that translation by hand for every query is tedious and easy to get wrong.

There is a second problem. The shape of the database (which tables and columns exist, called the **schema**) changes as the app grows: you add a phone number, split a name into two fields, add an index to speed up a search. Those changes must happen on every developer laptop, on the test server and on production, in the same order, without losing data and without stopping a live site that thousands of people are using. Doing that by typing commands into each database by hand does not scale.

This topic covers the tools for both problems: **ORMs** for the translation, and **migrations** for changing the schema safely.

### The picture to keep in your head

Imagine a large library. Books sit on numbered shelves (rows in tables), and you, the program, want to think in terms of "authors and their books".

- An **ORM** (object-relational mapper) is a librarian. You say "give me Ada and her books" in your language, and the librarian works out which shelves to visit, which means writing the SQL for you. Each kind of thing the librarian knows about is a **model**: a class in your code that describes one table, with one attribute per column.
- The librarian keeps a notepad of everything you borrowed, changed or added during your visit. At the end, you **commit**, and all those changes are written to the shelves together, inside one **transaction** (a group of changes that either all happen or none do). That notepad is the ORM's **session**.
- A careless request makes the librarian walk back and forth: "fetch these 100 authors", then, one at a time, "now fetch this author's books". That is 101 trips. This is the **N+1 query problem**, and it is the most common ORM performance bug.
- A **migration** is one entry in the library's renovation log: "Change 12: add a shelf for phone numbers". The log is numbered, each entry knows which one came before it, and the library keeps a ticked list of which entries it has already done. Any new branch can replay the log from entry 1 and end up identical.

Where the analogy breaks: the librarian is not slow by nature. Each "trip" is a network round trip to the database, which might take a millisecond, so 101 trips instead of 2 is the real cost.

### Step by step: catching an N+1 and fixing it

Say there are 50 users, each with one order, and you want to show every user with their order count. In Python with SQLAlchemy:

```python
for u in s.scalars(select(User)):
    _ = len(u.orders)
```

1. `select(User)` sends one query: `SELECT ... FROM users`. 50 user objects come back. Query count: 1.
2. The loop reaches the first user and reads `u.orders`. The orders were not loaded yet (this behaviour is **lazy loading**), so the ORM quietly sends `SELECT ... FROM orders WHERE user_id = 1`. Count: 2.
3. The same happens for user 2, user 3, and so on up to user 50. Count: 51.
4. Now change the query to load the related rows up front (**eager loading**): `select(User).options(selectinload(User.orders))`.
5. The ORM sends one query for users and one more for all their orders together (`WHERE user_id IN (1, 2, ..., 50)`). Count: 2.

| Approach | Queries for 50 users |
| --- | --- |
| lazy loading | 51 |
| eager loading (`selectinload`) | 2 |

The code inside the loop did not change at all. That is why N+1 is easy to miss: the fix is in how you ask, not in what you do with the result. Turning on SQL logging during development makes it visible.

### What a migration tool actually does

With a tool such as Alembic (Python), Prisma Migrate or Django migrations, the workflow looks like this:

1. You change a model, for example add a `phone` attribute to `User`.
2. You ask the tool to generate a migration. It compares your models with the database and writes a small file with an **upgrade** step (add the column) and usually a **downgrade** step (remove it).
3. You read the file, because generators make mistakes (a rename looks like "drop the old column, add a new one", which deletes data), and you commit it with your code.
4. On deploy, the tool checks its tracking table in the database (Alembic's is `alembic_version`) to see which migrations already ran, and runs only the new ones, in order.

The golden rule: once a migration has run anywhere other than your laptop, never edit it. Other databases have already ticked it off and will not run it again. Write a new migration instead.

### Changing a busy database without breaking it

On a table with 50 million rows that is being written to constantly, some schema changes are dangerous. A plain `ALTER TABLE` in PostgreSQL usually takes a **lock** that blocks every read and write on that table until it finishes. Building an index the normal way blocks writes for minutes. And during a deploy, old and new versions of your app run side by side, so renaming a column breaks the old version instantly.

The standard answer is **expand and contract**: split one breaking change into several safe ones. To rename `users.name` to `full_name`:

1. **Expand**: add `full_name` as an optional (nullable) column. Old code ignores it.
2. Deploy code that writes to both columns.
3. Copy existing values into `full_name` in small batches (a **backfill**).
4. Deploy code that reads only `full_name`.
5. **Contract**: in a later release, drop `name`.

Each step works with the version of the app that ran just before it.

### How you will use this

- Pick the level that fits the query: an ORM for everyday create, read, update and delete; a **query builder** (functions that assemble SQL) or raw SQL for reports and performance-critical paths.
- Turn on SQL logging in development (`echo=True` in SQLAlchemy) and look for a query repeated once per row.
- Keep migrations in the repository, review them in pull requests, and run them once per deploy as a separate step, not from every app instance at startup.
- On PostgreSQL, use `CREATE INDEX CONCURRENTLY` on busy tables and set a `lock_timeout` so a blocked migration fails fast instead of freezing the app.
- For any rename, type change or drop, plan the expand and contract steps before writing code.

## Core idea

### The problem: two worlds that do not match

A relational database stores data in **tables** made of **rows** and **columns**, linked by **foreign keys** (a column that points to another table's primary key). Your program, on the other hand, works with **objects**: a `User` with a list of `Order` objects inside it. Translating between the two is called **object-relational mapping**, and the mismatch between them (tables are flat, objects are nested; SQL is set-based, code is loop-based) is called the **object-relational impedance mismatch**.

There are three common ways to bridge it.

| Approach | What you write | Example tools | Good at | Weak at |
| --- | --- | --- | --- | --- |
| **Raw SQL** | SQL strings with parameters | `psycopg`, `database/sql` (Go), `pg` (Node) | Full control, every database feature, easy to tune | Lots of boilerplate, mapping rows by hand, easy to drift from schema |
| **Query builder** | Function chains that produce SQL | Knex, Kysely, SQLAlchemy Core, jOOQ, sqlc (generates code from SQL) | Composable queries, type safety, still "thinks in SQL" | Still need to map results; less magic for relationships |
| **ORM** | Classes or models; the library writes SQL | SQLAlchemy ORM, Django ORM, Prisma, Drizzle, Hibernate, GORM, Entity Framework | Fast CRUD, relationships, migrations tooling, less code | Hidden queries, N+1 problems, complex queries get awkward |

None of these is "correct". Many teams use an ORM for everyday create/read/update/delete (**CRUD**) and drop to raw SQL for reports or performance-critical paths. Most ORMs allow this.

### How an ORM works under the hood

An ORM has a few moving parts that are worth naming because they explain most surprises:

- **Model (entity)**: a class that describes a table. Each attribute maps to a column.
- **Session / unit of work**: an object that tracks which model instances you created, changed or deleted. When you **commit** (or **flush**), it turns those changes into `INSERT`, `UPDATE` and `DELETE` statements inside a **transaction**.
- **Identity map**: inside one session, each database row is represented by at most one object, so loading user 7 twice returns the same object.
- **Lazy loading**: related objects (`user.orders`) are not loaded until you touch them. Touching them fires a new query.
- **Eager loading**: you tell the ORM up front to fetch related rows, usually with a `JOIN` or a second `IN (...)` query.

Lazy loading is convenient but causes the famous **N+1 query problem**: load 100 users (1 query), then loop and read each user's orders (100 more queries). The fix is eager loading (`selectinload` in SQLAlchemy, `include` in Prisma, `prefetch_related` in Django).

### Schema-first vs code-first

- **Code-first**: you change the model classes, and a tool **autogenerates** a migration by comparing models with the database (Alembic autogenerate, Django `makemigrations`, Prisma `migrate dev`, Drizzle Kit `generate`).
- **Schema-first (database-first)**: you write SQL migrations by hand and generate code from the schema (sqlc, jOOQ, Prisma `db pull`).

Both end in the same place: a folder of migration files that is the single source of truth for how the schema evolves.

### What a migration is

A **migration** is a small, versioned script that moves the schema from one version to the next, for example "add column `phone` to `users`". Key properties:

- **Ordered**: each migration has an id and knows which one comes before it. Alembic stores a `down_revision` in each file; Flyway uses `V1__`, `V2__` filename prefixes.
- **Tracked**: the tool keeps a small table in the database (`alembic_version`, `_prisma_migrations`, `flyway_schema_history`) recording which migrations have already run, so running "migrate" twice is safe.
- **Up and down**: an **upgrade** applies the change; a **downgrade** reverses it. Downgrades are useful in development but often impossible in production (you cannot un-drop a column's data), so many teams roll *forward* with a new migration instead.
- **Immutable once shared**: after a migration has run anywhere outside your laptop, never edit it. Write a new one.

```mermaid
flowchart LR
  A["Edit model class"] --> B["Generate migration file"]
  B --> C["Review SQL in pull request"]
  C --> D["CI applies to a test database"]
  D --> E["Deploy: run migrate step"]
  E --> F["Start new app version"]
  F --> G["alembic_version updated"]
```

### Why production migrations are risky

On a small table, `ALTER TABLE` finishes instantly. On a table with 50 million rows that is being written to all the time, the same statement can:

1. **Take a lock**. In PostgreSQL most `ALTER TABLE` forms take an `ACCESS EXCLUSIVE` lock, which blocks every read and write on that table until it finishes. Worse, while it *waits* for that lock behind a long-running query, every new query queues up behind it, so a "quick" migration can freeze the app.
2. **Rewrite the table**. Some changes (changing a column type, or in old versions adding a column with a default) copy every row.
3. **Break running code**. During a deploy, old and new app versions run at the same time. If the migration renames a column, the old version starts failing immediately.

Modern PostgreSQL (11 and later) adds a column with a constant default without rewriting the table, and `CREATE INDEX CONCURRENTLY` builds an index without blocking writes. MySQL 8 has `ALGORITHM=INSTANT` for many column additions. Knowing which operations are cheap on your database version is part of the job.

### The expand-and-contract pattern

The standard way to make a breaking change with zero downtime is **expand and contract** (also called **parallel change**). You split one dangerous change into several safe steps, each deployed separately.

```mermaid
sequenceDiagram
  participant M as Migration
  participant App as App code
  participant DB as Database
  M->>DB: 1. Expand: add new column (nullable)
  App->>DB: 2. Write to old and new column
  M->>DB: 3. Backfill old rows in batches
  App->>DB: 4. Read from new column only
  M->>DB: 5. Contract: drop old column
```

Renaming `users.name` to `users.full_name` becomes: add `full_name`, dual-write, backfill, switch reads, stop writing `name`, then drop `name` in a later release. Each step is backward compatible with the app version running before it.

### Safe vs risky operations (PostgreSQL)

| Operation | Usually safe? | Safer way |
| --- | --- | --- |
| Add nullable column | Yes | Just do it |
| Add column with constant default (PG 11+) | Yes | Avoid volatile defaults like `random()` |
| Add `NOT NULL` to existing column | Risky (full scan under lock) | Add a `CHECK (col IS NOT NULL) NOT VALID`, then `VALIDATE CONSTRAINT`, then set `NOT NULL` |
| Create index | Risky (blocks writes) | `CREATE INDEX CONCURRENTLY` (cannot run inside a transaction) |
| Add foreign key | Risky | Add with `NOT VALID`, then `VALIDATE CONSTRAINT` separately |
| Rename or drop column | Breaks old code | Expand and contract |
| Change column type | Often rewrites table | New column + backfill + switch |

Also set a **lock timeout** (`SET lock_timeout = '5s'`) in migrations so a blocked `ALTER` fails fast instead of queueing the whole app behind it; then retry.

## Example

All three examples use Python 3.12+, SQLAlchemy 2.0 and Alembic 1.x with SQLite, so they run with no server. Install with `pip install "sqlalchemy>=2.0" alembic`.

### 1. Define models and use the ORM

```python
# models.py
from sqlalchemy import ForeignKey, String, create_engine, select
from sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column, relationship

class Base(DeclarativeBase):   # all models inherit from this; it holds the table metadata
    pass

class User(Base):
    __tablename__ = "users"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(100))
    orders: Mapped[list["Order"]] = relationship(back_populates="user")

class Order(Base):
    __tablename__ = "orders"
    id: Mapped[int] = mapped_column(primary_key=True)
    total_cents: Mapped[int]
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    user: Mapped[User] = relationship(back_populates="orders")

if __name__ == "__main__":
    engine = create_engine("sqlite:///shop.db", echo=False)  # echo=True prints every SQL statement
    Base.metadata.create_all(engine)  # fine for a demo; real apps use migrations instead

    with Session(engine) as session:          # the unit of work
        ada = User(name="Ada", orders=[Order(total_cents=1200), Order(total_cents=550)])
        session.add(ada)                      # nothing sent to the DB yet
        session.commit()                      # INSERTs run here, in one transaction

        stmt = select(User).where(User.name == "Ada")
        user = session.scalars(stmt).one()
        print(user.name, sum(o.total_cents for o in user.orders))
```

```text
Ada 1750
```

The `select()` call is SQLAlchemy 2.0 style: you build a statement object and execute it, rather than the older `session.query(...)` API.

### 2. Spot and fix an N+1 query

```python
# nplus1.py
from sqlalchemy import create_engine, event, select
from sqlalchemy.orm import Session, selectinload
from models import Base, Order, User

engine = create_engine("sqlite://")           # in-memory database
Base.metadata.create_all(engine)
queries = []
event.listen(engine, "before_cursor_execute",  # count every SQL statement sent
             lambda *args: queries.append(args[2]))

with Session(engine) as s:
    s.add_all([User(name=f"u{i}", orders=[Order(total_cents=100)]) for i in range(50)])
    s.commit()

    queries.clear()
    for u in s.scalars(select(User)):          # 1 query for users...
        _ = len(u.orders)                      # ...plus 1 lazy query per user
    print("lazy:", len(queries))

    s.expire_all()                             # forget loaded objects so we reload
    queries.clear()
    for u in s.scalars(select(User).options(selectinload(User.orders))):
        _ = len(u.orders)                      # orders already loaded with one IN (...) query
    print("eager:", len(queries))
```

```text
lazy: 51
eager: 2
```

51 round trips became 2. In production each round trip might cost a millisecond or more, so this matters long before the data is "big".

### 3. A real migration workflow with Alembic, including expand and contract

```bash
alembic init migrations                     # creates alembic.ini and migrations/
# In alembic.ini set:   sqlalchemy.url = sqlite:///shop.db
# In migrations/env.py set:   from models import Base; target_metadata = Base.metadata
rm shop.db                                  # start clean: migrations now own the schema
alembic revision --autogenerate -m "create users and orders"
alembic upgrade head                        # apply all pending migrations
alembic current                             # which revision is the DB at?
```

```text
INFO  [alembic.autogenerate.compare] Detected added table 'users'
INFO  [alembic.autogenerate.compare] Detected added table 'orders'
  Generating .../migrations/versions/1a2b3c4d5e6f_create_users_and_orders.py ...  done
INFO  [alembic.runtime.migration] Running upgrade  -> 1a2b3c4d5e6f, create users and orders
1a2b3c4d5e6f (head)
```

Now we want to rename `users.name` to `full_name` without downtime. Step one is the **expand** migration, written by hand so it does exactly what we intend (autogenerate would see a rename as "drop + add" and lose data):

```python
# migrations/versions/2b3c4d5e6f7a_add_full_name.py
"""expand: add users.full_name and backfill"""
from alembic import op
import sqlalchemy as sa

revision = "2b3c4d5e6f7a"
down_revision = "1a2b3c4d5e6f"   # the migration this one builds on

def upgrade() -> None:
    op.add_column("users", sa.Column("full_name", sa.String(100), nullable=True))  # nullable = cheap
    # Backfill. On a big Postgres table do this in batches of a few thousand rows.
    op.execute("UPDATE users SET full_name = name WHERE full_name IS NULL")

def downgrade() -> None:
    op.drop_column("users", "full_name")
```

```bash
alembic upgrade head
alembic history
```

```text
INFO  [alembic.runtime.migration] Running upgrade 1a2b3c4d5e6f -> 2b3c4d5e6f7a, expand: add users.full_name and backfill
1a2b3c4d5e6f -> 2b3c4d5e6f7a (head), expand: add users.full_name and backfill
<base> -> 1a2b3c4d5e6f, create users and orders
```

Then you deploy app code that writes both columns and reads `full_name`. Only after every running instance uses `full_name` do you ship a **contract** migration that drops `name`. (Your revision ids will be random hex, not the ones shown.)

On PostgreSQL, a migration that adds an index to a busy table would look like this, because `CONCURRENTLY` cannot run inside the transaction Alembic normally opens:

```python
def upgrade() -> None:
    with op.get_context().autocommit_block():   # step outside the migration transaction
        op.create_index("ix_orders_user_id", "orders", ["user_id"], postgresql_concurrently=True)
```

## Pitfalls

- **Editing a migration that already ran elsewhere.** Other databases recorded it as applied and will never re-run it, so environments silently diverge. Always add a new migration instead.
- **Trusting autogenerate blindly.** Autogenerate cannot detect renames (it emits drop + add, which deletes data), may miss server defaults or check constraints, and ignores data changes. Read every generated file before committing.
- **N+1 queries from lazy loading.** Turn on SQL logging in development (`echo=True`, Prisma `log: ["query"]`) and eager-load relationships you know you will use.
- **Long locks in production.** Creating an index without `CONCURRENTLY`, adding `NOT NULL` or a foreign key in one step, or a single giant `UPDATE` backfill can block the table. Use the safe patterns above, set `lock_timeout`, and backfill in batches.
- **Shipping a breaking schema change in the same deploy as the code.** Old instances still run during a rolling deploy. Make every migration backward compatible with the previous app version (expand and contract).
- **Running migrations from every app instance at startup.** Ten pods racing to migrate causes lock fights or double runs. Run migrations once, as a separate deploy step or job.
- **Using `create_all()` (or `prisma db push`) in production.** These sync the schema without a migration history, so you lose the audit trail and the ability to reproduce the schema. Use them only for prototypes and tests.
- **Holding a session open too long.** A session that lives across a slow HTTP call keeps a transaction and connection open. Keep sessions short, one per request or job.

> **Note:** A migration must be safe to run while the *previous* version of your app is still serving traffic. If a change would break the old code, split it into expand and contract steps across separate deploys.

## Revision questions

<details>
<summary>What is the N+1 query problem and how do you fix it in an ORM?</summary>

Loading N parent rows with one query and then lazily loading each parent's children triggers N extra queries, so N+1 in total. Fix it with eager loading: `selectinload`/`joinedload` in SQLAlchemy, `include` in Prisma, `prefetch_related` in Django, so related rows come back in one or two queries.

</details>

<details>
<summary>Why should you never edit a migration file after it has been applied to a shared environment?</summary>

The migration tool records the migration's id as applied and will not run it again, so the edited version never reaches databases that already ran the old one. Environments drift apart silently. Write a new migration that makes the correction.

</details>

<details>
<summary>What would happen if you ran `CREATE INDEX` (without `CONCURRENTLY`) on a 100-million-row PostgreSQL table during peak traffic?</summary>

The statement takes a lock that blocks inserts, updates and deletes on the table for the whole time the index builds, which could be minutes. Writes pile up, requests time out and the app may appear down. `CREATE INDEX CONCURRENTLY` avoids blocking writes at the cost of a slower build, and must run outside a transaction.

</details>

<details>
<summary>Describe the steps to rename a column with zero downtime.</summary>

Expand: add the new column. Deploy code that writes to both columns. Backfill old rows in batches. Deploy code that reads from the new column only and stops writing the old one. Contract: drop the old column in a later migration. Each step is compatible with the app version before it.

</details>

<details>
<summary>When would you choose a query builder or raw SQL over a full ORM?</summary>

When queries are complex (reporting, window functions, bulk operations), when you need precise control for performance, or when you want the SQL to be obvious in code review. Many teams combine them: an ORM for simple CRUD and raw SQL or a query builder for the hard parts.

</details>

<details>
<summary>Practical task: write an Alembic `upgrade()` that adds a nullable `phone` column (string, 20 chars) to `users`, and the matching `downgrade()`.</summary>

```python
def upgrade() -> None:
    op.add_column("users", sa.Column("phone", sa.String(20), nullable=True))

def downgrade() -> None:
    op.drop_column("users", "phone")
```

Nullable means no table rewrite and no default needed, so it is safe on a large live table.

</details>

## Related

- [[databases-relational]]
- [[sql-indexes-queries]]
- [[transactions-isolation]]
- [[testing-backend]]
- [[devops/ci-cd-pipelines]]
- [[golang/databases-go]]
