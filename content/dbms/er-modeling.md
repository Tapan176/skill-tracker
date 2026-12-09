---
title: "ER modelling"
summary: "Designing a database on paper first: entities, attributes, relationships, cardinality and participation, weak entities, specialization, and the rules for mapping an ER diagram to relational tables."
parent: null
order: 30
level: beginner
tags: [dbms, er-model, schema-design]
updated: 2026-12-09
sources:
  - https://www.postgresql.org/docs/current/ddl.html
  - https://mermaid.js.org/syntax/entityRelationshipDiagram.html
  - https://www.lucidchart.com/pages/er-diagrams
  - https://dbmsbook.org/
---

## TL;DR

The **entity-relationship (ER) model** (Peter Chen, 1976) describes data as **entities** (things), **attributes** (their properties) and **relationships** (how things connect), with **cardinality** (1:1, 1:N, M:N) and **participation** (mandatory or optional) constraints. You draw it first, then **map** it mechanically to tables: entity to table, 1:N to a foreign key on the "many" side, M:N to a junction table, weak entity to a table whose key includes the owner's key.

## Explained simply

### The problem, before any jargon

A database stores facts in tables, and once real data is in those tables, changing their shape is painful. Yet the most common way people start is to open an editor and type `CREATE TABLE` straight away. A week later they discover that a customer can have two delivery addresses, that a course can be taught by two teachers, or that a phone number column is holding three numbers separated by commas. Each discovery means migrating data, fixing queries and apologising.

Most of these mistakes come from not asking simple questions early: what are the *things* we store facts about, what identifies each one, and how many of one can be connected to how many of another? **Entity-relationship (ER) modelling**, introduced by Peter Chen in 1976, is a way of answering those questions on paper, as a diagram, before any table exists. Once the diagram is right, turning it into tables is almost mechanical.

### The picture to keep in your head

Describe the business as short sentences, and treat the grammar as the design.

- The **nouns** are **entities**: the things you keep data about, like Customer, Order, Pizza. Each individual customer is one entity; the collection of all customers is an **entity set**, which later becomes a table, with one row per entity.
- The **adjectives** are **attributes**: facts about a noun, like a customer's name or a pizza's price. An attribute that is guaranteed to be different for every entity, like an email address or an ID number, is a **key**: it lets you point at exactly one row.
- The **verbs** are **relationships**: how nouns connect, like "a customer *places* an order".
- For every verb you ask "how many?" on both sides. The answer is the **cardinality**: **1:1** (one to one), **1:N** (one to many), or **M:N** (many to many).
- You also ask "must it happen?". If every order must have a customer, that side has **total participation** (mandatory). If a customer may exist with no orders yet, that is **partial participation** (optional).

Some attributes need extra care. One with parts, like a full name made of first and last, is **composite**: store the parts as separate columns. One that can hold many values for the same entity, like several phone numbers, is **multi-valued**: it needs its own table. One you can calculate, like age from birth date, is **derived**: compute it instead of storing it.

Diagrams draw all this in **crow's foot notation**: a line between two boxes, with marks at each end. `||` means exactly one, `o{` means zero or many, `|{` means one or many, `|o` means zero or one.

### Step by step: a small pizza shop

Requirements, in the owner's words: "Customers place orders. An order can have several kinds of pizza, and for each one we note how many. Some orders are delivered by one of our drivers; pick-up orders have no driver."

1. **Find the nouns.** Customer, Order, Pizza, Driver. Each gets a key: `customer_id`, `order_id`, `pizza_id`, `driver_id`.
2. **Attach attributes.** Customer: name, email. Pizza: name, price. Order: placed_at. Driver: name. Quantity is not a fact about the order alone, nor about the pizza alone; it is a fact about *this pizza in this order*. Keep it aside for step 4.
3. **Find the verbs.** Customer *places* Order. Order *contains* Pizza. Driver *delivers* Order.
4. **Ask "how many?" for each verb, from both sides.**

| Relationship | One A has how many B? | One B has how many A? | Cardinality |
| --- | --- | --- | --- |
| Customer places Order | many orders | exactly one customer | 1:N |
| Order contains Pizza | one or more pizzas | many orders | M:N, with attribute `qty` |
| Driver delivers Order | many orders | zero or one driver | 1:N, optional |

5. **Ask "must it happen?".** Every order must have a customer (total). An order must contain at least one pizza (total). A driver is optional for an order (partial).
6. **Map to tables** using fixed rules:
   - Each entity becomes a table: `customer`, `orders`, `pizza`, `driver`.
   - For each **1:N**, put a **foreign key** (a column holding the other table's key) on the **many** side. So `orders` gets `customer_id NOT NULL`, because every order has exactly one customer, and `driver_id` that may be NULL, because delivery is optional.
   - The **M:N** cannot be a single column on either side, since an order would need a list of pizzas and a pizza a list of orders. It becomes its own **junction table**, `order_item(order_id, pizza_id, qty)`, whose key is the pair `(order_id, pizza_id)`. That is exactly where `qty` lives.

Result: five tables, no lists hidden in columns, and every fact stored once. Changing a pizza's price touches one row.

### Two special shapes

- A **weak entity** has no key of its own and only makes sense attached to an **owner**. Line 3 of order 501 is unique only inside order 501. Its table's key is the owner's key plus its own **partial key**: `(order_id, line_no)`. Delete the order and its lines go too (`ON DELETE CASCADE`).
- **Specialization** splits one entity into subtypes, such as Person into Student and Teacher, which share a name but have different extra facts. You can store that as one table with a `type` column, as one base table plus a table per subtype, or as fully separate tables. Each choice trades NULL columns against extra joins.

### Questions that settle most arguments

- *Entity or attribute?* If the thing has facts of its own or is shared (an address with street and city used by several people), make it an entity.
- *Relationship or entity?* If the relationship collects several attributes or links to other things (an enrollment with a grade, a term and a payment), promote it to an entity.
- *Does history matter?* If you need old values (past addresses), you need a separate table with dates, not a single column.

### When you will meet this

- Starting a new app or feature: sketch the diagram from the requirements before writing migrations.
- A column holding comma-separated values: a multi-valued attribute or an M:N that was never given its own table.
- A table where you must pick between two foreign keys pointing "the wrong way": re-ask the "how many?" question.
- Reading an unfamiliar schema: draw its ER diagram to see the cardinalities at a glance.
- Interviews and exams: "map this ER diagram to tables" is a standard question, answered with the rules in step 6.

## Core idea

### Why model before creating tables

Jumping straight to `CREATE TABLE` bakes in misunderstandings. An ER diagram forces you to ask: what are the real-world things, which facts identify them, and how many of one can relate to how many of another? It is the **conceptual design** step of the classic pipeline:

```mermaid
flowchart LR
  R["Requirements"] --> C["Conceptual design: ER diagram"]
  C --> L["Logical design: relational schema"]
  L --> N["Normalization"]
  N --> P["Physical design: indexes, partitions"]
```

### Building blocks

- **Entity**: a distinguishable thing about which we store data (Student, Course, Order). An **entity set** is the collection of all entities of the same type; the entity set becomes a table and each entity a row.
- **Attribute**: a property of an entity or relationship (name, price). Kinds:
  - **Simple vs composite**: `name` vs `name = (first, last)`. Composite attributes are flattened to separate columns.
  - **Single-valued vs multi-valued**: a person has one birth date but many phone numbers. Multi-valued attributes become a separate table.
  - **Stored vs derived**: `age` is derived from `birth_date`; do not store it, compute it.
  - **Key attribute**: uniquely identifies an entity (underlined in Chen notation; marked PK in crow's foot).
- **Relationship**: an association between entities (a Student *enrolls in* a Course). The **degree** is the number of participating entity sets (binary is by far the most common; ternary exists, for example Supplier-Part-Project). Relationships can have their own attributes (`grade` on Enrollment, `quantity` on OrderItem).
- **Role**: when the same entity set participates twice, the roles name the sides: Employee *manages* Employee (manager, report). This is a **recursive** (unary) relationship.

### Cardinality and participation

**Cardinality ratio** says how many entities on one side can relate to an entity on the other:

| Type | Meaning | Example |
| --- | --- | --- |
| **1:1** | each A relates to at most one B and vice versa | Person - Passport |
| **1:N** | one A relates to many B, each B to at most one A | Department - Employee |
| **M:N** | many on both sides | Student - Course |

**Participation constraint** says whether every entity must take part:

- **Total (mandatory)**: every Employee must belong to a Department (drawn as a double line in Chen notation, or a "one and only one" end in crow's foot).
- **Partial (optional)**: a Department may have no employees yet.

Crow's foot ends are read as (min, max) pairs: `|o` zero or one, `||` exactly one, `o{` zero or many, `|{` one or many. Mermaid's `erDiagram` uses the same marks.

```mermaid
erDiagram
  CUSTOMER ||--o{ ORDERS : places
  ORDERS ||--|{ ORDER_ITEM : contains
  PRODUCT ||--o{ ORDER_ITEM : "appears in"
  CUSTOMER {
    bigint id PK
    string email UK
    string name
  }
  ORDERS {
    bigint id PK
    bigint customer_id FK
    date placed_on
  }
  PRODUCT {
    bigint id PK
    string name
    decimal price
  }
  ORDER_ITEM {
    bigint order_id PK
    bigint product_id PK
    int qty
  }
```

Reading it: a customer places zero or many orders; an order belongs to exactly one customer; an order contains one or more items; a product appears in zero or many items. The M:N between Order and Product has been resolved into `ORDER_ITEM`, which carries the relationship attribute `qty`.

### Weak entities

A **weak entity** has no key of its own and exists only in relation to an **owner (strong) entity** through an **identifying relationship**. It has a **partial key** (discriminator) that is unique only within one owner. Example: `Dependent` of an `Employee`: dependent "Sam" is unique only for a given employee. Another: `OrderItem` line numbers within an order (`order_id, line_no`).

The weak entity's table key is the **owner's key + the partial key**, and it has total participation in the identifying relationship, usually with `ON DELETE CASCADE`.

### Specialization and generalization (EER)

The **enhanced ER (EER)** model adds inheritance. **Specialization** splits an entity into subtypes (Person -> Student, Teacher); **generalization** merges common features upwards. Constraints: **disjoint vs overlapping** (can a person be both?) and **total vs partial** (must every person be one of the subtypes?). Three mapping strategies:

| Strategy | Tables | Good when | Cost |
| --- | --- | --- | --- |
| **Single table** | One table with a `type` column and nullable subtype columns | Few subtype columns, queries across types | Many NULLs, weaker constraints |
| **Table per subtype** (class-table) | Base table + one table per subtype keyed by the same PK | Distinct subtype attributes | Joins to rebuild an entity |
| **Table per concrete class** | Each subtype table has all columns | Subtypes queried separately | Duplicated columns, hard cross-type queries |

### Mapping ER to relational tables

Apply these rules in order:

1. **Strong entity**: one table; simple attributes become columns; composite attributes flatten; pick a primary key.
2. **Weak entity**: table with owner's PK as FK plus partial key; PK is the combination.
3. **1:1**: put the FK on either side (prefer the side with total participation), with `UNIQUE`. Or merge the tables if both are total.
4. **1:N**: put the FK on the **N side**. If the "1" side is optional for the many side, the FK is nullable.
5. **M:N**: new **junction (associative) table** containing both FKs; its PK is the pair (or a surrogate plus a unique pair); relationship attributes become columns.
6. **Multi-valued attribute**: new table with the owner's key + the value.
7. **Ternary relationship**: a table with three FKs; the PK depends on the cardinalities.
8. **Recursive relationship**: FK to the same table (`manager_id`) for 1:N; junction table for M:N (for example "friends").

```mermaid
flowchart LR
  A["Entity"] --> T1["Table"]
  B["1:N relationship"] --> F["FK on the N side"]
  C["M:N relationship"] --> J["Junction table with two FKs"]
  D["Multi-valued attribute"] --> M["Child table"]
  E["Weak entity"] --> W["Table with owner key in PK"]
```

### Common modelling choices

- **Entity or attribute?** If it has its own attributes or relationships (an Address with street, city, and shared by several people), make it an entity; otherwise an attribute.
- **Relationship or entity?** If a relationship has many attributes and itself relates to other things (an Enrollment with grade, term, a payment), promote it to an entity. This is also how you handle M:N with history.
- **Time**: "current" vs "historical" values. A person's address over time requires a table with `valid_from`/`valid_to` (a temporal design).
- **Notation**: Chen (diamonds for relationships), crow's foot (the one used by most tools and Mermaid), UML class diagrams. They express the same ideas.

## Example

### Worked design: a library

Requirements: members borrow books; a book title can have many physical copies; each loan records the dates; members have several phone numbers; a branch has many copies.

Entities and relationships:

- `MEMBER(member_id, name, email)` with multi-valued `phone`
- `BOOK(isbn, title)` (the abstract title)
- `COPY(barcode, status)` belongs to exactly one `BOOK` and one `BRANCH`
- `LOAN` is M:N between `MEMBER` and `COPY` over time with attributes `loaned_on`, `due_on`, `returned_on`

```mermaid
erDiagram
  MEMBER ||--o{ MEMBER_PHONE : has
  MEMBER ||--o{ LOAN : borrows
  COPY ||--o{ LOAN : "is lent in"
  BOOK ||--|{ COPY : "has copies"
  BRANCH ||--o{ COPY : holds
  MEMBER {
    bigint member_id PK
    string email UK
    string name
  }
  MEMBER_PHONE {
    bigint member_id PK
    string phone PK
  }
  BOOK {
    string isbn PK
    string title
  }
  COPY {
    string barcode PK
    string isbn FK
    int branch_id FK
    string status
  }
  BRANCH {
    int branch_id PK
    string name
  }
  LOAN {
    bigint loan_id PK
    bigint member_id FK
    string barcode FK
    date loaned_on
    date due_on
    date returned_on
  }
```

`LOAN` gets its own surrogate key because the same member may borrow the same copy more than once over time; a pair `(member_id, barcode)` would not be unique.

### Resulting tables

```sql
CREATE TABLE member (
  member_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email text NOT NULL UNIQUE,
  name text NOT NULL
);
CREATE TABLE member_phone (                       -- multi-valued attribute
  member_id bigint REFERENCES member ON DELETE CASCADE,
  phone text,
  PRIMARY KEY (member_id, phone)
);
CREATE TABLE book (isbn text PRIMARY KEY, title text NOT NULL);
CREATE TABLE branch (branch_id int PRIMARY KEY, name text NOT NULL);
CREATE TABLE copy (                               -- 1:N from book and from branch: FK on the N side
  barcode text PRIMARY KEY,
  isbn text NOT NULL REFERENCES book,
  branch_id int NOT NULL REFERENCES branch,
  status text NOT NULL DEFAULT 'available'
);
CREATE TABLE loan (                               -- resolved M:N with attributes
  loan_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  member_id bigint NOT NULL REFERENCES member,
  barcode text NOT NULL REFERENCES copy,
  loaned_on date NOT NULL,
  due_on date NOT NULL,
  returned_on date,
  CHECK (due_on >= loaned_on)
);
```

### Weak entity mapping

`Employee(emp_id)` owns `Dependent(name, birth_date)`; `name` is the partial key.

```sql
CREATE TABLE dependent (
  emp_id int REFERENCES employee(emp_id) ON DELETE CASCADE,
  name text,
  birth_date date,
  PRIMARY KEY (emp_id, name)      -- owner key + partial key
);
```

### Quick estimate sanity check

Cardinality helps size tables. If 10,000 members borrow about 2 books per month, `loan` grows by around 240,000 rows per year (illustrative), which suggests an index on `(member_id)` and `(barcode)` and a plan for archiving old loans.

## Pitfalls

- **Modelling a many-to-many as a plain FK.** Storing a comma-separated list of ids in a column violates first normal form and cannot be indexed or constrained.
- **Putting relationship attributes on one entity.** `grade` belongs to Enrollment, not to Student or Course.
- **Storing derived attributes** (age, order total) that can drift. If you must cache them for speed, document it as deliberate denormalization (see [[denormalization]]).
- **Using a name as a key.** Natural keys that change, or that are not truly unique, break foreign keys.
- **Confusing cardinality with participation.** "One-to-many" says nothing about whether the many side is mandatory.
- **Wrong side of the foreign key.** In 1:N the FK always lives on the N side; reversing it forces repeating or multi-valued data.
- **Over-using inheritance tables.** Deep class hierarchies make joins expensive; prefer a `type` column or composition unless subtypes differ substantially.
- **Forgetting history.** A column that overwrites old values destroys the audit trail; model effective dates when the past matters.

> **Note:** ER diagrams are a communication tool, not a database. Different notations draw cardinality at opposite ends of the line (Chen notation puts the ratio near the *far* entity in some textbooks and the near one in others). Always read the notation's legend.

## Revision questions

<details>
<summary>What is the difference between an entity, an attribute and a relationship?</summary>

An entity is a distinguishable object about which data is stored (Customer), an attribute is a property of an entity or relationship (email), and a relationship is an association between entities (Customer places Order). Entity sets map to tables, attributes to columns, and relationships to foreign keys or junction tables.

</details>

<details>
<summary>How do you map a many-to-many relationship to tables?</summary>

Create a junction (associative) table with a foreign key to each side. Its primary key is the combination of the two FKs, or a surrogate key plus a unique constraint if repeated pairs are allowed. Attributes of the relationship, like `quantity` or `grade`, are columns of the junction table.

</details>

<details>
<summary>What is a weak entity and how is it mapped?</summary>

A weak entity cannot be identified without an owner entity; it has only a partial key. It maps to a table whose primary key is the owner's primary key plus the partial key, with a foreign key to the owner, typically `ON DELETE CASCADE`, and total participation.

</details>

<details>
<summary>Where does the foreign key go in a 1:N and in a 1:1 relationship?</summary>

For 1:N it goes on the N side. For 1:1 it can go on either side with a `UNIQUE` constraint; prefer the side with total participation so it can be `NOT NULL`, or merge the tables if both sides are mandatory.

</details>

<details>
<summary>Compare cardinality and participation constraints.</summary>

Cardinality bounds the maximum number of related entities (1:1, 1:N, M:N). Participation bounds the minimum: total means each entity must participate (at least one), partial means it may not. Together they give the (min, max) pairs shown by crow's foot symbols.

</details>

<details>
<summary>How can you represent inheritance (specialization) in relational tables?</summary>

Single table with a type discriminator, table per subtype joined to a base table by a shared key, or a full table per concrete class. The trade-off is NULLs and weak constraints (single table) versus joins (class-table) versus duplication and cross-type queries (concrete-class).

</details>

## Related

- [[relational-model]] for the target model of the mapping
- [[keys-and-constraints]] for choosing keys and foreign-key actions
- [[functional-dependencies]] for checking the resulting tables with normalization
- [[denormalization]] for when and how to bend a clean design for speed
- [[sql-fundamentals]] for the DDL used to create the schema
- [[backend/system-design]] for where data modelling fits in larger designs
- [[backend/database-normalization]] for the backend perspective on normal forms
