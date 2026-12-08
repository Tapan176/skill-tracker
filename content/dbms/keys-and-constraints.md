---
title: "Keys and integrity constraints"
summary: "Super, candidate, primary, alternate, foreign, composite and surrogate keys, plus NOT NULL, UNIQUE, CHECK and referential actions (CASCADE, SET NULL, RESTRICT). How a DBMS keeps data valid."
parent: relational-model
order: 10
level: beginner
tags: [dbms, keys, constraints, integrity]
updated: 2026-12-08
sources:
  - https://www.postgresql.org/docs/current/ddl-constraints.html
  - https://dev.mysql.com/doc/refman/8.4/en/create-table-foreign-keys.html
  - https://www.sqlite.org/foreignkeys.html
  - https://www.postgresql.org/docs/current/datatype-uuid.html
---

## TL;DR

A **key** is a set of attributes that identifies rows. A **super key** is any such set, a **candidate key** is a minimal super key, and the **primary key** is the candidate you choose as the main identifier. A **foreign key** points at a key in another table to link rows. **Integrity constraints** (`NOT NULL`, `UNIQUE`, `PRIMARY KEY`, `FOREIGN KEY`, `CHECK`) let the database itself reject invalid data, which is far more reliable than checking in application code.

## Core idea

### The key hierarchy

Using `Student(sid, email, name, dept)` where `sid` and `email` are both unique:

| Term | Definition | Example |
| --- | --- | --- |
| **Super key** | Any set of attributes whose values are unique across rows. May contain extra attributes. | `{sid}`, `{sid, name}`, `{email, dept}` |
| **Candidate key** | A *minimal* super key: remove any attribute and uniqueness is lost. | `{sid}`, `{email}` |
| **Primary key (PK)** | The one candidate key chosen as the row identifier. Cannot be NULL. One per table. | `sid` |
| **Alternate key** | Candidate keys not chosen as PK. Usually enforced with `UNIQUE`. | `email` |
| **Composite key** | A key made of two or more attributes. | `{sid, cid}` in `Enrolled` |
| **Foreign key (FK)** | Attribute(s) in one table whose values must match a key (usually the PK) of another table, or be NULL. | `Enrolled.sid -> Student.sid` |
| **Surrogate key** | An artificial, meaningless identifier (auto-increment integer or UUID) created by the system. | `id bigint generated always as identity` |
| **Natural key** | A key made of real-world data. | email, ISBN, country code |

Candidate keys are determined by **meaning** (the rules of the real world), not by whatever happens to be unique in today's data. Two students sharing a name today does not make `name` a non-key forever, and no one-student-per-name uniqueness makes it a key either.

```mermaid
flowchart TB
  SK["Super keys: sid, sid+name, email+dept ..."]
  CK["Candidate keys: sid, email"]
  PK["Primary key: sid"]
  AK["Alternate key: email"]
  SK --> CK
  CK --> PK
  CK --> AK
```

### Integrity constraints

An **integrity constraint** is a rule the DBMS enforces on every change. There are four classic categories:

1. **Domain constraints**: the value must be of the declared type and satisfy `CHECK` (for example `gpa BETWEEN 0 AND 4`).
2. **Entity integrity**: a primary key is unique and never NULL.
3. **Referential integrity**: every non-NULL foreign key value matches an existing key in the referenced table.
4. **User-defined (semantic) constraints**: business rules via `CHECK`, triggers, exclusion constraints, assertions (the SQL standard `CREATE ASSERTION` is not implemented by mainstream engines).

| Constraint | Meaning | NULLs | Per table |
| --- | --- | --- | --- |
| `NOT NULL` | Column must have a value | Forbidden | Per column |
| `UNIQUE` | No two rows share the value(s) | Allowed; see below | Many |
| `PRIMARY KEY` | `UNIQUE` + `NOT NULL`; identifies the row | Forbidden | One |
| `FOREIGN KEY` | Value must exist in the parent key | Allowed (NULL means "no parent") | Many |
| `CHECK (expr)` | Row-level boolean rule | `NULL` result counts as pass | Many |
| `DEFAULT` | Value if none given (not strictly a constraint) | - | Per column |

**UNIQUE and NULL.** In standard SQL and in PostgreSQL, MySQL (InnoDB) and SQLite, multiple NULLs are allowed in a `UNIQUE` column because `NULL = NULL` is unknown, not true. SQL Server treats NULLs as equal in a unique index and allows only one. PostgreSQL 15 added `UNIQUE NULLS NOT DISTINCT` to forbid duplicate NULLs. A **CHECK** passes when the expression is TRUE *or unknown*, so `CHECK (age > 0)` does not reject NULL; add `NOT NULL` for that.

### Foreign keys and referential actions

A foreign key creates a **parent** (referenced) and **child** (referencing) relationship. Constraints trigger on three things: inserting a child with a missing parent, updating a child to point at a missing parent, and deleting or updating the parent while children exist. The last case is configurable with **referential actions**:

| Action | On parent `DELETE`/`UPDATE` |
| --- | --- |
| `NO ACTION` (default) | Reject if children exist; check happens at end of statement (and can be deferred to commit) |
| `RESTRICT` | Reject immediately; cannot be deferred |
| `CASCADE` | Delete or update the matching children too |
| `SET NULL` | Set the child's FK to NULL (column must be nullable) |
| `SET DEFAULT` | Set the child's FK to its default value |

Choosing between them is a modelling decision: deleting a customer should probably **not** cascade to invoices that the law requires you to keep (`RESTRICT`), while deleting an order should cascade to its `order_item` rows because items have no meaning alone (`CASCADE`). PostgreSQL 15 can also restrict `SET NULL`/`SET DEFAULT` to a subset of columns of a composite FK.

```mermaid
erDiagram
  CUSTOMER ||--o{ ORDERS : places
  ORDERS ||--|{ ORDER_ITEM : contains
  CUSTOMER {
    bigint id PK
    text email UK
  }
  ORDERS {
    bigint id PK
    bigint customer_id FK
  }
  ORDER_ITEM {
    bigint order_id FK
    int line_no
    int qty
  }
```

Foreign keys can be **self-referencing** (`employee.manager_id -> employee.id`) and can be **deferrable** (`DEFERRABLE INITIALLY DEFERRED` in PostgreSQL and SQLite), meaning the check runs at commit so you can insert two rows that reference each other in one transaction. MySQL's InnoDB does not support deferrable constraints.

> **Indexes and FKs.** A PK or `UNIQUE` constraint automatically creates an index. A **foreign key does not** in PostgreSQL: index the child column yourself or parent deletes and joins will scan the whole child table. MySQL InnoDB does create one automatically if missing.

### Surrogate vs natural keys

| | Natural key | Surrogate key |
| --- | --- | --- |
| Meaning | Real-world value (email, ISBN) | None |
| Stability | Can change (people change emails) | Never changes |
| Size | Often wide text | 4-16 bytes |
| FKs referencing it | Must cascade on change | Stable |
| Risk | Business rules change | Duplicates possible unless you also add `UNIQUE` on the natural key |

Common practice: use a surrogate PK for joins and foreign keys, **and** keep a `UNIQUE` constraint on the natural candidate key so business duplicates are still impossible. Surrogates include:

- **Auto-increment / identity** (`GENERATED ALWAYS AS IDENTITY` in PostgreSQL and standard SQL, `AUTO_INCREMENT` in MySQL): compact and ordered, so inserts append to the end of the B+ tree index. IDs reveal volume and are guessable.
- **UUID**: globally unique, can be generated by clients or in distributed systems. Random UUIDv4 values scatter inserts across the index (page splits, poorer cache locality); time-ordered **UUIDv7** (RFC 9562) keeps them roughly sequential.

### Composite keys

A **composite key** is needed when no single attribute identifies a row. In the junction table `Enrolled(sid, cid, grade)`, one student can take many courses and one course has many students, so `(sid, cid)` together is the key. Column order matters for the underlying index: a PK on `(sid, cid)` accelerates `WHERE sid = ?` but not `WHERE cid = ?` alone.

### Where to enforce rules

Enforce invariants **in the database** because applications have bugs, there are multiple writers (scripts, admin tools, other services) and races between "check then insert" steps. Application-level validation is still needed for friendly error messages, but the DB constraint is the last line of defence. A `UNIQUE` constraint is the *only* race-free way to guarantee uniqueness.

## Explained simply

Think of a school register. Every pupil has a **roll number** (primary key) and also a unique **email** (alternate key). The pair "roll number + name" would also never repeat, but it is wasteful because the roll number alone is enough, so it is a super key but not a candidate key.

The sports club keeps its own list that says "Roll 17 plays football". Roll 17 must exist in the school register: that is a **foreign key**. If a pupil leaves the school, the club has three choices: refuse to let them leave while they are still in the club (`RESTRICT`), automatically strike them from the club list (`CASCADE`), or keep the row but write "unknown pupil" (`SET NULL`).

Constraints are the school's rules written on the door: no blank names (`NOT NULL`), no two pupils with the same roll number (`PRIMARY KEY`), marks between 0 and 100 (`CHECK`). The door guard (DBMS) checks them every time, so nobody can sneak in bad data.

## Example

### A schema using all constraint types (PostgreSQL syntax)

```sql
CREATE TABLE department (
  dept_id   int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,   -- surrogate key
  code      text NOT NULL UNIQUE,                           -- natural alternate key
  name      text NOT NULL
);

CREATE TABLE student (
  sid       bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email     text NOT NULL UNIQUE,
  name      text NOT NULL,
  gpa       numeric(3,2) CHECK (gpa BETWEEN 0 AND 4),
  dept_id   int REFERENCES department(dept_id)
              ON DELETE SET NULL                            -- dept closes: keep student
);

CREATE TABLE course (
  cid       int PRIMARY KEY,
  credits   int NOT NULL CHECK (credits > 0)
);

CREATE TABLE enrolled (
  sid       bigint REFERENCES student(sid)  ON DELETE CASCADE,
  cid       int    REFERENCES course(cid)   ON DELETE RESTRICT,
  grade     text   CHECK (grade IN ('A','B','C','D','F')),
  PRIMARY KEY (sid, cid)                                    -- composite key
);
CREATE INDEX ON enrolled (cid);   -- PK index covers (sid, cid); add one for cid lookups
```

### Constraints in action

```sql
INSERT INTO department (code, name) VALUES ('CS', 'Computer Science');
INSERT INTO student (email, name, gpa, dept_id) VALUES ('a@example.com', 'Asha', 3.9, 1);

INSERT INTO student (email, name, gpa, dept_id) VALUES ('a@example.com', 'Dup', 3.0, 1);
-- ERROR: duplicate key value violates unique constraint "student_email_key"

INSERT INTO student (email, name, gpa, dept_id) VALUES ('b@example.com', 'Ben', 5.0, 1);
-- ERROR: new row for relation "student" violates check constraint "student_gpa_check"

INSERT INTO student (email, name, gpa, dept_id) VALUES ('c@example.com', 'Cy', 3.1, 99);
-- ERROR: insert or update on table "student" violates foreign key constraint

DELETE FROM department WHERE dept_id = 1;   -- OK: Asha's dept_id becomes NULL (SET NULL)
```

### Deferred constraint for mutually referencing rows

```sql
CREATE TABLE husband (id int PRIMARY KEY, wife_id int);
CREATE TABLE wife    (id int PRIMARY KEY, husband_id int REFERENCES husband(id) DEFERRABLE INITIALLY DEFERRED);
ALTER TABLE husband ADD FOREIGN KEY (wife_id) REFERENCES wife(id) DEFERRABLE INITIALLY DEFERRED;

BEGIN;
INSERT INTO husband VALUES (1, 1);
INSERT INTO wife    VALUES (1, 1);   -- each references the other; checked only at COMMIT
COMMIT;
```

### Finding candidate keys (exam style)

Relation `R(A, B, C)` with `A -> B` and `B -> C` (functional dependencies, see [[functional-dependencies]]): the closure of `{A}` is `{A, B, C}`, so `A` is a candidate key. `{A, B}` is a super key but not a candidate because `A` alone suffices.

## Pitfalls

- **Treating observed uniqueness as a key.** Pick keys from business rules, not from sample data.
- **Assuming FKs create indexes (PostgreSQL).** Missing child-side indexes cause slow parent deletes and joins, and long locks.
- **Using `CASCADE` everywhere.** A single `DELETE` can silently wipe huge amounts of data. Prefer `RESTRICT` unless children truly belong to the parent.
- **Relying on application-level uniqueness checks.** "SELECT then INSERT" races under concurrency; use a `UNIQUE` constraint and handle the error.
- **Forgetting NULL semantics.** `UNIQUE` allows multiple NULLs (except SQL Server), `CHECK` passes on NULL, and an FK with NULL is not checked.
- **Random UUIDv4 as clustered primary key** (for example MySQL InnoDB, where the PK is the clustered index): causes page splits and bloated secondary indexes. Prefer sequential or time-ordered IDs.
- **Exposing surrogate IDs publicly.** Sequential IDs leak counts and invite enumeration; add authorization checks or a separate public identifier.
- **SQLite foreign keys are off by default.** Run `PRAGMA foreign_keys = ON;` on every connection.

> **Note:** MySQL parses but ignores inline `REFERENCES` column definitions; you must use a table-level `FOREIGN KEY (...) REFERENCES ...` clause and an engine that supports it (InnoDB). Checking the actual behaviour with a test insert is cheap.

## Revision questions

<details>
<summary>Explain super key, candidate key and primary key with an example.</summary>

A super key is any attribute set that uniquely identifies rows (`{sid, name}`). A candidate key is a minimal super key (`{sid}`, `{email}`). The primary key is the one candidate key chosen as the identifier; it is unique and not NULL. Other candidates are alternate keys, typically enforced with `UNIQUE`.

</details>

<details>
<summary>What is a foreign key and what are the referential actions?</summary>

A foreign key is a column set whose values must match a key in a parent table or be NULL. When a parent row is deleted or updated, the action decides what happens to children: `NO ACTION`/`RESTRICT` reject the change, `CASCADE` propagates it, `SET NULL` and `SET DEFAULT` replace the child's value.

</details>

<details>
<summary>Surrogate or natural primary key: which would you choose and why?</summary>

Usually a surrogate key for the PK because it is small, stable and never needs to cascade when business data changes, combined with a `UNIQUE` constraint on the natural key to keep real-world duplicates out. Natural keys are fine when they are truly immutable, short and standardised (for example ISO country codes).

</details>

<details>
<summary>Can a UNIQUE column contain NULL? How many?</summary>

In the SQL standard and PostgreSQL, MySQL and SQLite, many NULLs are allowed because NULL is not equal to NULL. SQL Server permits only one. PostgreSQL 15+ can reject duplicate NULLs with `UNIQUE NULLS NOT DISTINCT`.

</details>

<details>
<summary>Why enforce constraints in the database rather than the application?</summary>

The database is the only component that sees every writer and can serialize concurrent changes, so it is the only place where uniqueness and referential integrity are race-free. Application checks can be bypassed by other services, scripts or bugs.

</details>

<details>
<summary>What are deferrable constraints and when do you need them?</summary>

A deferrable constraint is checked at commit rather than at each statement. You need it for circular references between rows, bulk reordering of unique values (swapping two unique values), or inserting parent and child in any order within one transaction. PostgreSQL and SQLite support it; MySQL InnoDB does not.

</details>

## Related

- [[relational-model]] for the model that keys and constraints belong to
- [[er-modeling]] for how keys appear in ER diagrams and map to tables
- [[functional-dependencies]] for deriving candidate keys via attribute closure
- [[sql-fundamentals]] for `CREATE TABLE`, DDL and NULL semantics
- [[indexing-structures]] for why PKs create indexes and how UUID choice affects them
- [[backend/databases-relational]] for practical schema design in applications
- [[backend/orm-migrations]] for evolving constraints safely
