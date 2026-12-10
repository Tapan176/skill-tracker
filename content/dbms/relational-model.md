---
title: "The relational model and relational algebra"
summary: "Codd's relational model: relations, tuples, attributes and domains, plus the algebra operators (select, project, join, union, difference, division) and how each maps to SQL. Includes a gentle intro to relational calculus."
parent: null
order: 20
level: beginner
tags: [dbms, relational-model, relational-algebra]
updated: 2026-12-09
sources:
  - https://www.seas.upenn.edu/~zives/03f/cis550/codd.pdf
  - https://www.postgresql.org/docs/current/tutorial-concepts.html
  - https://dbmsbook.org/
  - https://www.sqlite.org/lang_select.html
---

## TL;DR

The **relational model** (E. F. Codd, 1970) represents all data as **relations**: sets of **tuples** (rows) over named **attributes** (columns), each drawn from a **domain** (type). **Relational algebra** is a small set of operators (select, project, union, difference, Cartesian product, rename, plus derived join, intersection, division) that take relations and return relations. SQL is a practical, declarative language built on this algebra, and optimizers rewrite queries into algebra trees internally.

## Explained simply

### The problem, before any jargon

Before 1970, most databases stored records as linked structures: a customer record pointed to its first order, which pointed to the next order, and so on. To answer a question, a programmer wrote code that walked those pointers in a particular order. If the question changed ("now show orders by product instead of by customer"), the code changed, and if the storage layout changed, every program broke.

E. F. Codd proposed a different idea, the **relational model**: store everything as simple flat tables, and answer questions with a small set of operations that take tables in and give tables out. You say *what* you want; the system works out *how* to get it. Every SQL database you will use (PostgreSQL, MySQL, SQLite, SQL Server, Oracle) is built on this idea, and the operations, called **relational algebra**, are exactly what the database turns your SQL into before running it.

### The picture to keep in your head

Think of a set of spreadsheet tabs, each with one header row.

- One tab is a **relation**; in SQL it is a **table**.
- Each data row is a **tuple**. Each column is an **attribute**, with a name.
- The allowed values for a column (whole numbers, text up to 50 characters, grades A to F) form its **domain**, roughly the column's data type plus rules.
- The tab's definition (its name and columns, such as `Student(sid, name, dept, gpa)`) is the **relation schema**. The rows it contains right now are the **relation instance**.
- The number of columns is the **degree**; the number of rows is the **cardinality**.

Then you get a handful of tools. Each tool takes one or two tabs and produces a brand-new tab, never changing the originals:

- **Selection** (σ, "sigma"): keep only the rows that pass a test, like a filter. In SQL that is the `WHERE` clause.
- **Projection** (π, "pi"): keep only some columns, like hiding the others. In SQL that is the column list after `SELECT`. Watch the names: SQL's `SELECT` keyword does *projection*, not selection.
- **Cartesian product** (×): pair every row of one tab with every row of another.
- **Join** (⋈): stitch two tabs together where values match, such as the same `sid`. It is a product followed by a selection.
- **Union** (∪) and **difference** (−): combine two lists, or remove one list's rows from another. Both tabs must have matching columns (**union-compatible**).
- **Rename** (ρ, "rho"): give a tab or column a new name, like SQL's `AS`.
- **Division** (÷): answer "who did *all* of these?".

Because every output is again a tab, tools chain together like pipes. That property is called **closure**.

Where the analogy breaks: a spreadsheet has row order and can repeat a row. A formal relation is a **set**: no duplicates and no order. Real SQL tables are **bags** (sets that allow duplicates), which is why SQL has `DISTINCT` and why rows come back in no promised order without `ORDER BY`.

### Step by step: who is enrolled in Databases?

Three small tables:

- Student: (1, Asha, CS, 3.9), (2, Ben, CS, 3.2), (3, Chen, EE, 3.7)
- Course: (10, Databases, CS, 4), (11, Algorithms, CS, 4), (12, Circuits, EE, 3)
- Enrolled (sid, cid, grade): (1, 10, A), (1, 11, A), (2, 10, B), (3, 12, A)

Question: names of students enrolled in a course titled Databases. In algebra: `π_name( σ_{title='Databases'}( Student ⋈ Enrolled ⋈ Course ) )`. Work inside out.

1. **Student ⋈ Enrolled** on `sid`: each enrolment gets its student's details. 4 rows: (Asha, 10), (Asha, 11), (Ben, 10), (Chen, 12).
2. **⋈ Course** on `cid`: attach course titles. Still 4 rows: (Asha, Databases), (Asha, Algorithms), (Ben, Databases), (Chen, Circuits).
3. **σ title = 'Databases'**: keep matching rows. 2 rows: (Asha, Databases), (Ben, Databases).
4. **π name**: keep only the name column. Result: {Asha, Ben}.

| Step | Operation | Rows out |
| --- | --- | --- |
| 1 | join Student and Enrolled | 4 |
| 2 | join Course | 4 |
| 3 | select title = Databases | 2 |
| 4 | project name | 2 |

A database **optimizer** would notice it can filter Course *first* (step 3 before step 2), so the join only carries the one Databases course instead of all three. That rewrite, called **pushing the selection down**, gives the same answer with less work, and it is possible precisely because the query is an algebra expression the system can rearrange.

### Step by step: division, "who took every CS course?"

1. The CS courses are {10, 11}.
2. For each student, list their courses: Asha {10, 11}, Ben {10}, Chen {12}.
3. Keep students whose set contains all of {10, 11}: only Asha (sid 1).

SQL has no division keyword, so you write it with counting (`GROUP BY` and `HAVING COUNT(...) =` the number of CS courses) or with a double "there is no CS course this student has not taken" (`NOT EXISTS` inside `NOT EXISTS`).

### Recipe versus description

Relational algebra is a **recipe**: do this, then this. **Relational calculus** describes the result in logic instead: "all students s such that s is in Student and s's gpa is above 3.5". **Codd's theorem** says the two can express exactly the same queries (for "safe" calculus, which excludes infinite answers like "every tuple not in Student"). SQL reads mostly like a description, and the database translates it into an algebra tree to execute.

### Rules that follow from the model

- Values are **atomic**: one value per cell, not a list. This is the basis of first normal form.
- **NULL** marks a missing or unknown value. The pure model does not have it; SQL adds it, with three-valued logic (true, false, unknown).
- Rows are identified by their values (keys), never by position.

### When you will meet this

- Reading a query plan: scans, filters, joins and projections are these operators with physical names.
- Interviews and exams: σ versus `SELECT`, set versus bag, and "write division in SQL" are classic questions.
- Debugging inflated counts: a join multiplied rows because SQL keeps duplicates.
- Choosing `UNION` (removes duplicates, slower) versus `UNION ALL` (keeps them, faster).
- Any time results "came out in a different order": tables have no order unless you ask with `ORDER BY`.

## Core idea

### Basic vocabulary

| Formal term | Everyday SQL term | Meaning |
| --- | --- | --- |
| **Relation** | Table | A set of tuples with the same attributes |
| **Tuple** | Row | One record: a list of values |
| **Attribute** | Column | A named property |
| **Domain** | Data type (plus constraints) | The set of allowed values for an attribute |
| **Degree (arity)** | Number of columns | |
| **Cardinality** | Number of rows | (Not the ER meaning of cardinality; see [[er-modeling]]) |
| **Relation schema** | `CREATE TABLE` definition | Name + attributes + domains, e.g. `Student(id, name, dept)` |
| **Relation instance** | Table contents now | The set of tuples at a moment |

Formally, a relation is a **set**, so it has no duplicate tuples and no row order, and attributes are identified by name rather than position. Real SQL tables are **bags (multisets)**: they can hold duplicate rows unless a key forbids it, and `SELECT` returns rows in no guaranteed order without `ORDER BY`. This set-versus-bag difference is a favourite interview probe.

Values are **atomic** (single, indivisible values) in the classic model. This is the root of **first normal form** (see [[functional-dependencies]]). The special marker **NULL** represents a missing or unknown value and is not a member of any domain value set in the pure model; SQL adds it with three-valued logic (see [[sql-fundamentals]]).

Keys identify tuples uniquely and foreign keys link relations; these constraints are covered in [[keys-and-constraints]].

### The sample database

We use these relations in all examples:

```text
Student(sid, name, dept, gpa)
Course(cid, title, dept, credits)
Enrolled(sid, cid, grade)      -- sid and cid are foreign keys
```

```mermaid
erDiagram
  STUDENT ||--o{ ENROLLED : takes
  COURSE ||--o{ ENROLLED : "taken in"
  STUDENT {
    int sid PK
    string name
    string dept
    float gpa
  }
  COURSE {
    int cid PK
    string title
    string dept
    int credits
  }
  ENROLLED {
    int sid FK
    int cid FK
    string grade
  }
```

### Relational algebra operators

Relational algebra is **closed**: every operator takes relations and returns a relation, so operators compose into expression trees. That tree is precisely what a query optimizer manipulates (see [[query-processing]]).

#### Fundamental operators

| Operator | Symbol | What it does | SQL |
| --- | --- | --- | --- |
| **Selection** | sigma, written `σ_condition(R)` | Keeps rows satisfying a predicate | `WHERE` |
| **Projection** | pi, `π_attrs(R)` | Keeps listed columns; removes duplicates in the pure model | `SELECT DISTINCT cols` |
| **Union** | `R ∪ S` | Tuples in either | `UNION` |
| **Set difference** | `R − S` | Tuples in R but not S | `EXCEPT` (Oracle: `MINUS`) |
| **Cartesian product** | `R × S` | Every pairing of tuples | `CROSS JOIN` / comma join |
| **Rename** | rho, `ρ_x(R)` | Renames relation or attributes | `AS` |

Union and difference require **union-compatible** relations: the same number of attributes with compatible domains.

#### Derived operators

These can be written with the fundamentals but are used so often they get names.

| Operator | Definition | SQL |
| --- | --- | --- |
| **Theta join** `R ⋈_θ S` | `σ_θ(R × S)` | `JOIN ... ON θ` |
| **Equi-join** | theta join where θ is only equalities | `JOIN ... ON a = b` |
| **Natural join** `R ⋈ S` | equi-join on all same-named attributes, shared columns kept once | `NATURAL JOIN` (avoid in production) |
| **Intersection** `R ∩ S` | `R − (R − S)` | `INTERSECT` |
| **Division** `R ÷ S` | tuples of R associated with *all* tuples of S | double `NOT EXISTS` or `GROUP BY ... HAVING COUNT` |
| **Left/right/full outer join** | join plus unmatched rows padded with NULL | `LEFT/RIGHT/FULL JOIN` |
| **Semijoin** `R ⋉ S` | rows of R that have a match in S, only R's columns | `WHERE EXISTS` |
| **Antijoin** | rows of R with no match in S | `WHERE NOT EXISTS` |

The extended algebra used by real engines also adds **aggregation / grouping** (`γ`), **sorting** and duplicate handling for bags. See [[sql-joins]] for join variants in SQL.

#### Writing expressions

Names of students in the CS department with gpa above 3.5:

```text
π_name( σ_{dept='CS' ∧ gpa>3.5}(Student) )
```

Names of students enrolled in a course titled 'Databases' (join of three relations):

```text
π_name( σ_{title='Databases'}( Student ⋈ Enrolled ⋈ Course ) )
```

Students who have taken **every** CS course (division):

```text
Enrolled(sid, cid)  ÷  π_cid( σ_{dept='CS'}(Course) )
```

An expression can be drawn as a tree, which is how the optimizer sees it:

```mermaid
flowchart TB
  P["π name"] --> S["σ title = Databases"]
  S --> J2["⋈ cid"]
  J2 --> J1["⋈ sid"]
  J2 --> C[Course]
  J1 --> St[Student]
  J1 --> E[Enrolled]
```

Because selection and join commute in useful ways, the optimizer can **push the selection down** below the joins (filter `Course` first), shrinking intermediate results. This is **logical optimization**.

### Relational calculus (short intro)

Algebra is **procedural**: it specifies a sequence of operations. **Relational calculus** is **declarative**: it describes the *result* using logic, not steps.

- **Tuple relational calculus (TRC)**: `{ t | Student(t) ∧ t.gpa > 3.5 }` reads "all tuples t in Student with gpa over 3.5". Quantifiers `∃` and `∀` express existence and "for all".
- **Domain relational calculus (DRC)**: variables range over attribute values: `{ <n> | ∃s,d,g ( Student(s,n,d,g) ∧ g > 3.5 ) }`. QBE (Query By Example) is based on DRC.

SQL is mostly TRC in flavour (`EXISTS`, `NOT EXISTS`) with algebra-like operators. **Codd's theorem** says relational algebra and *safe* relational calculus have the same expressive power. A language with at least that power is called **relationally complete**. "Safe" excludes queries with infinite answers such as `{ t | ¬Student(t) }`.

Neither algebra nor calculus can express **transitive closure** (all ancestors of a node); that is why SQL needed recursive CTEs (see [[advanced-sql]]).

### Mapping algebra to SQL

```mermaid
flowchart LR
  A["Relational algebra tree"] --> B["SQL text"]
  B --> C["Parser then logical plan"]
  C --> D["Optimizer rewrites algebra"]
  D --> E["Physical plan: scans, hash joins"]
```

SQL clause order of **evaluation** is `FROM` (products and joins), `WHERE` (σ), `GROUP BY`, `HAVING`, `SELECT` (π and expressions), `DISTINCT`, `ORDER BY`, `LIMIT`. This is explored in [[sql-fundamentals]].

## Example

### Setup (runs on PostgreSQL, SQLite and MySQL 8)

```sql
CREATE TABLE student  (sid int PRIMARY KEY, name text, dept text, gpa numeric(3,2));
CREATE TABLE course   (cid int PRIMARY KEY, title text, dept text, credits int);
CREATE TABLE enrolled (sid int REFERENCES student(sid), cid int REFERENCES course(cid), grade text,
                       PRIMARY KEY (sid, cid));

INSERT INTO student VALUES (1,'Asha','CS',3.9),(2,'Ben','CS',3.2),(3,'Chen','EE',3.7);
INSERT INTO course  VALUES (10,'Databases','CS',4),(11,'Algorithms','CS',4),(12,'Circuits','EE',3);
INSERT INTO enrolled VALUES (1,10,'A'),(1,11,'A'),(2,10,'B'),(3,12,'A');
```

### Selection, projection and join

Algebra: `π_name( σ_{title='Databases'}( Student ⋈ Enrolled ⋈ Course ) )`

```sql
SELECT DISTINCT s.name
FROM student s
JOIN enrolled e ON e.sid = s.sid
JOIN course   c ON c.cid = e.cid
WHERE c.title = 'Databases';
```

```text
 name
------
 Asha
 Ben
```

`DISTINCT` is there because projection in the pure algebra removes duplicates; SQL does not unless you ask.

### Difference and division

Students enrolled in nothing (algebra: `π_sid(Student) − π_sid(Enrolled)`):

```sql
SELECT sid FROM student
EXCEPT
SELECT sid FROM enrolled;
-- no rows in the sample data
```

Students who took **every** CS course (division):

```sql
SELECT e.sid
FROM enrolled e
JOIN course c ON c.cid = e.cid AND c.dept = 'CS'
GROUP BY e.sid
HAVING COUNT(DISTINCT e.cid) = (SELECT COUNT(*) FROM course WHERE dept = 'CS');
```

```text
 sid
-----
   1
```

The same with double negation ("there is no CS course that the student has not taken"):

```sql
SELECT s.sid FROM student s
WHERE NOT EXISTS (
  SELECT 1 FROM course c
  WHERE c.dept = 'CS'
    AND NOT EXISTS (SELECT 1 FROM enrolled e WHERE e.sid = s.sid AND e.cid = c.cid)
);
```

This returns only `sid = 1`: Ben took Databases but not Algorithms, and Chen took no CS course. Division is rare in practice but common in interviews.

### Set vs bag

```sql
SELECT dept FROM student;            -- bag: CS, CS, EE (duplicates kept)
SELECT DISTINCT dept FROM student;   -- set: CS, EE
SELECT dept FROM student UNION SELECT dept FROM course;      -- set semantics, removes duplicates
SELECT dept FROM student UNION ALL SELECT dept FROM course;  -- bag semantics, keeps all
```

`UNION ALL` is faster because it skips duplicate elimination.

## Pitfalls

- **Treating a table as ordered.** Relations have no row order; without `ORDER BY` the order is whatever the executor produced.
- **Forgetting bag semantics.** Joins can multiply rows; `COUNT(*)` after a join may overcount. Use `DISTINCT` or restructure with a semijoin (`EXISTS`).
- **Mixing up cardinality meanings.** In relational theory cardinality is the row count; in ER modelling it is the 1:N relationship type.
- **Using `NATURAL JOIN` in real code.** Adding a column with the same name to either table silently changes the join condition.
- **Confusing σ and SELECT.** SQL's `SELECT` is projection (π); selection is `WHERE`. Classic exam trap.
- **Expecting `INTERSECT`/`EXCEPT` to treat NULLs like `=`.** Set operators treat NULLs as equal (not distinct), unlike comparisons in `WHERE`.
- **Forgetting union-compatibility.** `UNION` needs the same number of columns and compatible types in the same positions, regardless of names.

> **Note:** The pure model forbids NULLs and duplicates; SQL permits both for practicality. Many "gotchas" in SQL come from that gap between the theory (sets, two-valued logic) and the implementation (bags, three-valued logic).

## Revision questions

<details>
<summary>What is the difference between a relation and a table?</summary>

A relation is a mathematical set of tuples over named attributes: no duplicates, no ordering. A SQL table is a bag: duplicate rows are possible unless a key or `UNIQUE` constraint prevents them, and rows have no guaranteed order. Tables also allow NULLs.

</details>

<details>
<summary>List the fundamental relational algebra operators and show which are derived.</summary>

Fundamental: selection, projection, union, set difference, Cartesian product, rename. Derived: all joins (theta, equi, natural, outer), intersection (`R − (R − S)`), division, semijoin and antijoin. Aggregation is an extension in the extended algebra.

</details>

<details>
<summary>How would you express "students who took all CS courses" in SQL, and what algebra operator is that?</summary>

It is relational division. In SQL use either `GROUP BY ... HAVING COUNT(DISTINCT cid) = (count of CS courses)` or a double `NOT EXISTS` ("no CS course exists that the student has not taken").

</details>

<details>
<summary>What is the difference between relational algebra and relational calculus?</summary>

Algebra is procedural: a sequence of operators to apply. Calculus is declarative: a logical formula describing the result. Codd's theorem shows that algebra and safe calculus are equally expressive, so a relationally complete language must be at least as expressive as either.

</details>

<details>
<summary>Why is selection pushdown a useful rewrite?</summary>

Filtering early reduces the number of tuples fed into joins and sorts, so intermediate results and I/O shrink. Since σ commutes with joins when the predicate involves only one side's attributes, the optimizer pushes it as close to the base tables as possible.

</details>

<details>
<summary>Which queries can relational algebra not express, and how does SQL cope?</summary>

Transitive closure (for example, all managers above an employee at any depth) cannot be expressed with a fixed number of algebra operators. SQL:1999 added recursive common table expressions (`WITH RECURSIVE`) to handle hierarchies and graph traversals.

</details>

## Related

- [[keys-and-constraints]] for how keys and foreign keys make relations well-behaved
- [[sql-fundamentals]] for the practical language that implements the algebra
- [[sql-joins]] for every join variant in detail
- [[advanced-sql]] for recursion, which goes beyond classical algebra
- [[query-processing]] for how algebra trees become physical plans
- [[functional-dependencies]] for normalization of relation schemas
- [[backend/databases-relational]] for the backend developer's view
