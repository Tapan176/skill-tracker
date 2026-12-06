---
title: "ORMs and migrations"
summary: "How code talks to a relational database: raw SQL, query builders and ORMs, plus how to change a live schema safely with versioned migrations and the expand-and-contract pattern."
parent: databases-relational
order: 40
level: intermediate
tags: [database]
updated: 2026-12-06
sources:
  - https://docs.sqlalchemy.org/en/20/orm/quickstart.html
  - https://alembic.sqlalchemy.org/en/latest/tutorial.html
  - https://www.prisma.io/docs/orm/prisma-migrate
  - https://www.postgresql.org/docs/current/sql-altertable.html
  - https://www.postgresql.org/docs/current/sql-createindex.html#SQL-CREATEINDEX-CONCURRENTLY
---

## TL;DR

Your application code needs to read and write rows in a relational database. You can write **raw SQL**, use a **query builder** that assembles SQL from function calls, or use an **ORM** that maps tables to classes. Whatever you pick, the database **schema** (tables, columns, indexes) changes over time, and those changes should live in versioned **migration** files that run in order, are reviewed like code, and are written so they never lock or break a running production system.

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

## Explained simply

Imagine a library (the database) where every book sits on a numbered shelf, and you (the program) think about "authors with their books". An ORM is a librarian who understands your request ("give me Ada and her books") and goes to the right shelves for you. Very handy, but if you ask "for each of these 100 authors, now fetch their books" one at a time, the librarian walks to the shelves 100 times. Asking once for "these 100 authors and all their books" is one trip.

Migrations are the renovation log for the library. Every time you add a shelf or relabel one, you write down "Change 12: add shelf for phone numbers" and tick it off when done. Any new branch of the library can replay the log from change 1 and end up identical. And you never relabel a shelf while people are still using the old label: you put up the new label next to the old one first, move the books, tell everyone about the new label, and only then remove the old one. That is expand and contract.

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
