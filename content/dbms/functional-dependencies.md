---
title: "Functional dependencies and normal forms"
summary: "The theory behind normalization: functional dependencies, attribute closure, Armstrong's axioms, finding candidate keys, 1NF to BCNF, 4NF and 5NF, and lossless and dependency-preserving decomposition."
parent: null
order: 50
level: intermediate
tags: [dbms, normalization, theory, schema-design]
updated: 2026-12-09
sources:
  - https://www.postgresql.org/docs/current/ddl-constraints.html
  - https://dl.acm.org/doi/10.1145/362384.362685
  - https://www.cs.cornell.edu/~jch/CS4320/
  - https://en.wikipedia.org/wiki/Boyce%E2%80%93Codd_normal_form
  - https://en.wikipedia.org/wiki/Fourth_normal_form
---

## TL;DR

A **functional dependency (FD)** `X -> Y` says that if two rows agree on the attributes `X`, they must agree on `Y`. FDs are the formal rules behind keys and normal forms. You compute the **closure** of an attribute set to find keys, then check each FD against the normal forms (1NF, 2NF, 3NF, BCNF, and the multivalued-dependency forms 4NF and 5NF) and decompose the table when a dependency causes redundancy. A good decomposition is **lossless** (a join gets back exactly the original rows) and, ideally, **dependency-preserving**.

## Explained simply

### The problem, before any jargon

Imagine one spreadsheet that records every order line of a small shop:

| order_id | customer_id | customer_city | product_id | product_name | qty |
| --- | --- | --- | --- | --- | --- |
| 1 | 7 | Pune | 100 | Pen | 3 |
| 1 | 7 | Pune | 101 | Book | 1 |
| 2 | 7 | Pune | 100 | Pen | 5 |

It works, but "customer 7 lives in Pune" is typed three times and "product 100 is a Pen" twice. Three things go wrong with that:

- Customer 7 moves to Mumbai, someone fixes one row and forgets the others. The data now contradicts itself.
- You add a new product, but there is nowhere to put it until someone orders it.
- You delete the only order for a product, and the product's name disappears with it.

These are called **update, insertion and deletion anomalies**. The fix is obvious once you see it: store each fact once, in its own table. The hard part is doing that systematically for a table with twenty columns, where the repeated facts are not obvious. This topic gives you the precise tools: a way to write down "what decides what", an algorithm to find the keys, and a checklist (the **normal forms**) that tells you which column is in the wrong table.

### The picture to keep in your head

Think of each column as a question, and ask: "if I know the answer to *this*, is the answer to *that* already decided?"

- Knowing `customer_id` decides `customer_city` (each customer lives in one city). We write this as `customer_id -> customer_city` and call it a **functional dependency (FD)**: whenever two rows agree on the left side, they must agree on the right side. The left side is the **determinant**.
- An FD is a business rule about all valid data, not a pattern you notice in today's rows. Three rows that happen to share a value prove nothing.
- The set of everything you can work out from some starting columns, by following FDs over and over, is that set's **closure**, written with a plus sign: `{customer_id}+`.
- If the closure of a set of columns is the whole table, those columns identify a row: they are a **superkey**. A superkey with nothing removable is a **candidate key**. A column that belongs to some candidate key is **prime**; others are **non-prime**.

The guiding rule: every fact should live in a table where its determinant is a key. A fact that hangs off something smaller than the key, or off another ordinary column, is a fact in the wrong place.

### Step by step: finding the key of the order table

Write the shop's rules as FDs (short names: O = order_id, C = customer_id, Ci = customer_city, P = product_id, N = product_name, Q = qty):

- `O -> C` (an order belongs to one customer)
- `C -> Ci`
- `P -> N`
- `{O, P} -> Q` (the quantity depends on the order and the product together)

Now compute closures with a simple loop: start with your columns, then keep adding the right side of any FD whose left side you already have, until nothing changes.

1. Which columns never appear on any right side? O and P. Nothing can produce them, so every key must contain both.
2. Closure of {O, P}: start with {O, P}.
3. `O -> C` applies: {O, P, C}.
4. `C -> Ci` applies: {O, P, C, Ci}.
5. `P -> N` applies: {O, P, C, Ci, N}.
6. `{O, P} -> Q` applies: {O, P, C, Ci, N, Q}. That is every column, and nothing more can be added.
7. So {O, P} is a superkey. Drop either column and the closure no longer covers the table ({O}+ is only {O, C, Ci}), so {O, P} is the one candidate key.

Now check each FD against that key:

| FD | Left side | Problem | Fix |
| --- | --- | --- | --- |
| `{O, P} -> Q` | the whole key | none | stays in `order_lines` |
| `P -> N` | part of the key | partial dependency | move to `products(P, N)` |
| `O -> C` | part of the key | partial dependency | move to `orders(O, C)` |
| `C -> Ci` | a non-key column | transitive dependency | move to `customers(C, Ci)` |

After the split, each table stores each fact once: `customers(C, Ci)`, `products(P, N)`, `orders(O, C)` and `order_lines(O, P, Q)`. Changing Pune to Mumbai is now a one-row update.

### The normal forms as a checklist

Each normal form fixes one kind of misplaced fact, and each includes the one before it.

- **1NF**: one value per cell. No `phones = "111, 222"`.
- **2NF**: no non-prime column depends on only *part* of a composite key (the `P -> N` problem).
- **3NF**: no non-prime column depends on another non-key column (the `C -> Ci` problem). The slogan: depend on "the key, the whole key, and nothing but the key".
- **BCNF**: stricter still. Every determinant of a non-trivial FD must be a superkey, with no exceptions. It only differs from 3NF when a table has overlapping composite candidate keys.
- **4NF** and **5NF**: deal with independent lists (a person's phones and hobbies stored in one table, forcing every combination) and rare three-way rules that FDs cannot express.

### Splitting without breaking anything

When you split a table, two questions matter:

- **Lossless join**: does joining the pieces give back exactly the original rows, with no invented ones? For a split into two pieces, it does when the shared columns are a key of at least one piece. `orders(O, C)` and `customers(C, Ci)` share C, which is the key of `customers`, so it is safe.
- **Dependency preservation**: can every original rule still be checked inside a single table? If a rule now spans two tables, enforcing it needs a join on every write.

3NF can always get both. BCNF can always get the first, but sometimes has to give up the second, which is why many designers stop at 3NF.

### When you will meet this

- Database course exams and interviews: "find the candidate keys", "what normal form is this in", "decompose to BCNF".
- Designing a schema: when the same value is typed into many rows, look for the FD behind it.
- Reviewing a bug where two rows disagree about the same fact (two cities for one customer): that is an update anomaly from a missing split.
- Deciding to denormalize for reporting speed: you should know which FD you are deliberately breaking.

## Core idea

This page is the theory under [[backend/database-normalization]], which shows the practical walk-through (anomalies, 1NF to 3NF by example). Here we go deeper: formal definitions, algorithms you are expected to run by hand in exams and interviews, and the cases (BCNF vs 3NF, 4NF, 5NF) that the practical page only mentions.

### Why we need a theory

Consider one table that stores everything about orders:

| order_id | customer_id | customer_city | product_id | product_name | qty |
| --- | --- | --- | --- | --- | --- |
| 1 | 7 | Pune | 100 | Pen | 3 |
| 1 | 7 | Pune | 101 | Book | 1 |
| 2 | 7 | Pune | 100 | Pen | 5 |

`customer_city` is repeated for every order line, and `product_name` for every sale. That redundancy causes three **anomalies**:

- **Update anomaly**: change Pune to Mumbai in one row and forget the others; the data now contradicts itself.
- **Insertion anomaly**: you cannot record a new product until somebody orders it (if `order_id` is part of the key).
- **Deletion anomaly**: deleting the only order line for a product also deletes the fact that the product exists.

The cause is always the same: some attribute is determined by only part of the key, or by a non-key. FDs let us name that cause precisely.

### Functional dependencies

An **FD** `X -> Y` (read "X determines Y") holds on a relation `R` when, for any two tuples `t1`, `t2` in `R`: if `t1[X] = t2[X]` then `t1[Y] = t2[Y]`. `X` is the **determinant**, `Y` the **dependent**.

Important points:

- An FD is a statement about **all valid data**, a business rule, not something you observe in a sample. A sample can disprove an FD but never prove it.
- A **trivial** FD has `Y` as a subset of `X` (`{a, b} -> a`). It always holds.
- A **non-trivial** FD has some attribute of `Y` outside `X`.
- A **full dependency** means `Y` depends on all of `X` and no proper subset of `X` is enough. A **partial dependency** means a proper subset of `X` already determines `Y`.
- A **transitive dependency** is `X -> Y` and `Y -> Z` with `Y` not determining `X`, giving `X -> Z` indirectly.

Examples for the table above (assuming each customer lives in one city and each product has one name):

- `customer_id -> customer_city`
- `product_id -> product_name`
- `order_id -> customer_id` (an order belongs to one customer)
- `{order_id, product_id} -> qty`

### Armstrong's axioms and derived rules

**Armstrong's axioms** (1974) are three inference rules. They are **sound** (they derive only FDs that truly follow) and **complete** (they derive every FD that follows).

| Rule | Statement |
| --- | --- |
| Reflexivity | If `Y` is a subset of `X`, then `X -> Y` |
| Augmentation | If `X -> Y`, then `XZ -> YZ` for any `Z` |
| Transitivity | If `X -> Y` and `Y -> Z`, then `X -> Z` |

Handy derived rules (provable from the three):

- **Union**: `X -> Y` and `X -> Z` give `X -> YZ`.
- **Decomposition** (projection): `X -> YZ` gives `X -> Y` and `X -> Z`.
- **Pseudotransitivity**: `X -> Y` and `WY -> Z` give `WX -> Z`.

The set of all FDs implied by a set `F` is the **closure of F**, written `F+`. It can be exponentially large, so we rarely compute it directly. Instead we compute the closure of an attribute set.

### Attribute closure

The **closure of an attribute set** `X` under `F`, written `X+`, is the set of all attributes functionally determined by `X`. The algorithm is a fixed-point loop:

1. Start with `result = X`.
2. Repeat: for each FD `A -> B` in `F`, if `A` is a subset of `result`, add `B` to `result`.
3. Stop when nothing changes.

`X -> Y` follows from `F` exactly when `Y` is a subset of `X+`. This one algorithm answers three questions: "does this FD hold?", "is this a superkey?" (is `X+` all attributes?), and "what are the candidate keys?".

### Keys from FDs

- A **superkey** is any attribute set whose closure is every attribute of `R`.
- A **candidate key** is a minimal superkey: removing any attribute breaks it. A relation can have several candidate keys.
- A **prime attribute** is a member of at least one candidate key; a **non-prime attribute** is in none.

A systematic way to find candidate keys:

1. Attributes that never appear on the right side of any FD must be in every key.
2. Attributes that appear only on the right side are in no key.
3. Start with the "must be in" set, compute its closure. If it covers `R`, it is the key. Otherwise add other attributes one at a time (smallest sets first) and test.

### Normal forms

```mermaid
flowchart LR
  A["1NF: atomic values"] --> B["2NF: no partial dependency"]
  B --> C["3NF: no transitive dependency"]
  C --> D["BCNF: every determinant is a superkey"]
  D --> E["4NF: no non-trivial multivalued dependency"]
  E --> F["5NF: no join dependency not implied by keys"]
```

Each form includes the previous one (every BCNF table is in 3NF, and so on).

**1NF (first normal form).** Every attribute holds one **atomic** value (no lists, no repeating groups, no nested tables) and rows are distinguishable. A column `phones = "111, 222"` violates 1NF. Modern engines with JSON or array columns blur this; the rule is really "a value you query or constrain individually should not be packed into one cell".

**2NF.** The table is in 1NF and no non-prime attribute depends on a **proper part** of a candidate key (no partial dependencies). It only matters when a key is composite. In the order table with key `{order_id, product_id}`, `product_name` depends on `product_id` alone, which is a partial dependency. Fix: move `product_id -> product_name` into a `products` table.

**3NF.** The table is in 2NF and for every non-trivial FD `X -> A`, at least one holds: `X` is a superkey, or `A` is a prime attribute. The informal version: every non-key attribute depends on "the key, the whole key, and nothing but the key". In the order table, `order_id -> customer_id` and `customer_id -> customer_city` make `customer_city` transitively dependent on `order_id`. Fix: a `customers` table.

**BCNF (Boyce-Codd normal form).** For every non-trivial FD `X -> A`, `X` must be a superkey. BCNF drops the "or A is prime" escape hatch of 3NF. Almost always 3NF and BCNF coincide; they differ only when a table has overlapping composite candidate keys.

Classic BCNF violation: a table `Teaches(student, course, instructor)` with the rules "each instructor teaches exactly one course" (`instructor -> course`) and "a student has one instructor per course" (`{student, course} -> instructor`). Candidate keys are `{student, course}` and `{student, instructor}`. The FD `instructor -> course` has a non-superkey determinant, yet `course` is prime, so the table is in 3NF but not BCNF. It has an update anomaly: if an instructor changes courses, every row of theirs must change.

**4NF and multivalued dependencies.** A **multivalued dependency (MVD)** `X ->> Y` means that for each value of `X`, the set of `Y` values is independent of all other attributes. Typical case: `Person(name, phone, hobby)` where a person has several phones and several hobbies independently. To avoid contradictions you must store every phone-hobby combination (2 phones x 3 hobbies = 6 rows), which is pure redundancy even though there are no non-trivial FDs. A relation is in **4NF** if it is in BCNF and every non-trivial MVD `X ->> Y` has `X` as a superkey. Fix: split into `PersonPhone(name, phone)` and `PersonHobby(name, hobby)`.

**5NF (project-join normal form).** A relation is in **5NF** if every **join dependency** is implied by its candidate keys. A join dependency says the table equals the natural join of some of its projections. A cyclic constraint such as "if a supplier supplies a part, the project uses that part, and the supplier supplies that project, then the supplier supplies that part to that project" cannot be captured by FDs or MVDs, and requires splitting into three binary tables. 5NF cases are rare in practice and mostly an exam topic; know that it exists and what it fixes.

Beyond that there are **DKNF** (domain-key normal form) and **6NF** (temporal databases, one non-key attribute per table), which are academic.

### Decomposition: lossless and dependency-preserving

To fix a violation we **decompose** `R` into smaller tables `R1`, `R2`. Two properties decide whether a decomposition is acceptable.

**Lossless-join decomposition.** `R1 JOIN R2` must equal `R` exactly, with no lost and no spurious (extra) tuples. For a binary split, it is lossless if and only if the common attributes form a key of at least one side:

`(R1 INTERSECT R2) -> R1` or `(R1 INTERSECT R2) -> R2` is in `F+`.

Splitting on a non-key column generates spurious rows: if you split `Teaches` into `(student, instructor)` and `(student, course)` the join may pair a student with an instructor and a course that never co-occurred.

**Dependency-preserving decomposition.** Every FD in `F` can be checked inside a single decomposed table (more precisely, the union of the projected FDs implies `F`). If not, enforcing the FD requires a join across tables on every write, which is expensive or needs triggers.

**The BCNF vs 3NF trade-off:**

| Property | 3NF synthesis | BCNF decomposition |
| --- | --- | --- |
| Lossless | Always achievable | Always achievable |
| Dependency-preserving | Always achievable | Not always possible |
| Redundancy removed | Almost all (some left in rare cases) | All FD-based redundancy |

`Teaches` is the standard example: the BCNF split into `(instructor, course)` and `(student, instructor)` loses the FD `{student, course} -> instructor`, because no table contains all three attributes. That is why textbooks say "3NF is always lossless and dependency-preserving; BCNF is lossless but may lose dependencies".

### Algorithms

**BCNF decomposition (analysis).**

1. Find any FD `X -> Y` in `R` that violates BCNF (`X` not a superkey, FD non-trivial).
2. Split `R` into `R1 = X+` (the closure restricted to `R`) and `R2 = (R - X+) union X`.
3. Recurse on `R1` and `R2` with the projected FDs until all tables are in BCNF.

**3NF synthesis (guarantees lossless and dependency-preserving).**

1. Compute a **canonical cover** `Fc` of `F`: split right sides to single attributes, remove extraneous left-side attributes, remove redundant FDs.
2. For each FD `X -> A` in `Fc` create a table `R(X, A)` (merge those with the same `X`).
3. If no table contains a candidate key of `R`, add one table holding a candidate key.
4. Drop any table that is contained in another.

**Canonical cover** is the minimal equivalent set of FDs: no extraneous attributes, no redundant FDs, one distinct left side per rule after merging. Test an attribute `B` in `AB -> C` for extraneousness by checking whether `A+` under `F` already contains `C`.

## Example

### Closure and candidate keys

Relation `R(A, B, C, D, E)` with `F = { A -> B, BC -> D, D -> E, E -> C }`.

```text
Which attributes never appear on any right side?  A      -> A must be in every key
Closure of {A}:
  start            {A}
  A -> B           {A, B}
  (BC not yet inside, D, E, C not reachable)
  A+ = {A, B}                      not all of R, so A alone is not a key

Try {A, C}:
  start            {A, C}
  A -> B           {A, B, C}
  BC -> D          {A, B, C, D}
  D -> E           {A, B, C, D, E}   all attributes -> superkey, minimal -> candidate key

Try {A, D}:  A+ -> B; D -> E; E -> C; BC -> D        = {A,B,C,D,E}  -> candidate key
Try {A, E}:  A -> B; E -> C; BC -> D; D -> E          = all           -> candidate key
Candidate keys: {A,C}, {A,D}, {A,E}   Prime attributes: A, C, D, E   Non-prime: B
```

Check normal forms. `A -> B`: determinant `A` is not a superkey and `B` is non-prime, and `B` depends on part of the key `{A, C}`: a partial dependency, so the table is not in 2NF. Decompose: `R1(A, B)` and `R2(A, C, D, E)`.

In `R2`, FDs `BC -> D` cannot be checked there (B left), but `D -> E` and `E -> C` remain. Keys of `R2`: `{A, C}`, `{A, D}`, `{A, E}`. `D -> E`: `D` is not a superkey, but `E` is prime, so 3NF holds; BCNF fails. Splitting for BCNF would lose the original FD `BC -> D`. Here is the textbook case of "3NF yes, BCNF with lost dependency".

### Python: attribute closure and key search

```python
from itertools import combinations

# FDs as (left_set, right_set)
F = [({"A"}, {"B"}), ({"B", "C"}, {"D"}), ({"D"}, {"E"}), ({"E"}, {"C"})]
ATTRS = {"A", "B", "C", "D", "E"}

def closure(x, fds):
    result = set(x)
    changed = True
    while changed:                      # fixed-point loop
        changed = False
        for left, right in fds:
            if left <= result and not right <= result:
                result |= right
                changed = True
    return result

def candidate_keys(attrs, fds):
    keys = []
    for size in range(1, len(attrs) + 1):
        for combo in combinations(sorted(attrs), size):
            s = set(combo)
            if any(k <= s for k in keys):      # skip supersets of known keys
                continue
            if closure(s, fds) == attrs:
                keys.append(s)
    return keys

print(sorted(closure({"A"}, F)))                 # ['A', 'B']
print([sorted(k) for k in candidate_keys(ATTRS, F)])
# [['A', 'C'], ['A', 'D'], ['A', 'E']]
```

Complexity: `closure` is O(|F| x |attrs|) per call; the key search is exponential in the number of attributes (it tries subsets), which is fine for the 5 to 10 attributes of an exam or a real table.

### TypeScript: the same closure

```ts
type FD = { left: Set<string>; right: Set<string> };

const isSubset = (a: Set<string>, b: Set<string>) => [...a].every((x) => b.has(x));

function closure(x: Set<string>, fds: FD[]): Set<string> {
  const result = new Set(x);
  let changed = true;
  while (changed) {
    changed = false;
    for (const { left, right } of fds) {
      if (isSubset(left, result) && !isSubset(right, result)) {
        right.forEach((a) => result.add(a));
        changed = true;
      }
    }
  }
  return result;
}
```

### Lossless check, with a SQL sanity test

Splitting `Teaches(student, course, instructor)` into `S1(student, instructor)` and `S2(student, course)` (common attribute `student`, which is not a key of either) is lossy. You can test a decomposition on real data:

```sql
-- Rows that exist after the join but not in the original are spurious.
SELECT s1.student, s2.course, s1.instructor
FROM s1 JOIN s2 ON s1.student = s2.student
EXCEPT
SELECT student, course, instructor FROM teaches;
-- any returned row proves the decomposition is lossy
```

### The 4NF fix

```sql
-- Before: person_info(name, phone, hobby)  -- phones and hobbies independent
-- After 4NF:
CREATE TABLE person_phone (name text, phone text, PRIMARY KEY (name, phone));
CREATE TABLE person_hobby (name text, hobby text, PRIMARY KEY (name, hobby));
-- 2 phones + 3 hobbies = 5 rows instead of 6, and no contradiction is possible
```

## Pitfalls

- Treating an FD as something you can read off sample data. FDs are business rules; a table that happens to have unique values today may not tomorrow. Ask what the domain guarantees.
- Forgetting that 2NF only applies when the key is composite. A table with a single-column key that is in 1NF is automatically in 2NF.
- Believing "normalize to BCNF always". BCNF can lose dependency preservation. Many designers stop at 3NF when BCNF would force cross-table checks.
- Mixing up 3NF and BCNF. The only difference is 3NF's allowance for a prime dependent; check overlapping candidate keys when deciding which form a table is in.
- Splitting tables without checking the lossless-join condition. A decomposition on a non-key common column produces spurious rows that look valid.
- Over-normalizing a read-heavy reporting schema, then paying for it with joins. Normal forms govern correctness of updates; see [[denormalization]] for when to relax them deliberately.
- Treating JSON or array columns as "automatically 1NF". If you filter or constrain individual elements, they are separate facts and probably deserve rows.
- Skipping the NULL question. FD theory assumes values are comparable; with NULLs, SQL treats NULL = NULL as unknown, so unique and FD semantics differ between engines.

> **Note:** Interview shortcut for key finding: compute the closure of attributes that appear only on left sides first. If their closure is everything, that is the only key. Mention prime vs non-prime attributes explicitly when you classify a normal form; it is what examiners check.

## Revision questions

<details>
<summary>What is a functional dependency and how do you test whether X -> Y follows from a set F?</summary>

`X -> Y` means any two rows with equal `X` values have equal `Y` values. It follows from `F` when `Y` is a subset of the attribute closure `X+` computed under `F`: start with `X`, repeatedly add the right side of every FD whose left side is already inside the result, until nothing changes.

</details>

<details>
<summary>State Armstrong's axioms. Why are they called sound and complete?</summary>

Reflexivity (`Y` subset of `X` gives `X -> Y`), augmentation (`X -> Y` gives `XZ -> YZ`), transitivity (`X -> Y`, `Y -> Z` give `X -> Z`). Sound means they never derive an FD that does not truly hold; complete means every FD logically implied by `F` can be derived with them.

</details>

<details>
<summary>What is the difference between 3NF and BCNF? Give an example of a table that is in 3NF but not BCNF.</summary>

3NF allows a non-trivial FD `X -> A` when `X` is a superkey or `A` is prime; BCNF requires `X` to be a superkey always. `Teaches(student, course, instructor)` with `instructor -> course` and candidate keys `{student, course}` and `{student, instructor}` is in 3NF (course is prime) but not BCNF, because `instructor` is not a superkey.

</details>

<details>
<summary>What makes a decomposition lossless, and what makes it dependency-preserving? Can BCNF always achieve both?</summary>

Lossless: joining the pieces returns exactly the original table; for a binary split, the shared attributes must be a key of at least one piece. Dependency-preserving: every original FD can be enforced inside a single piece. BCNF decomposition is always lossless but not always dependency-preserving; 3NF synthesis guarantees both.

</details>

<details>
<summary>What is a multivalued dependency and what does 4NF do about it?</summary>

An MVD `X ->> Y` says the set of `Y` values for a given `X` is independent of the other attributes, for example a person's phones and hobbies. Storing both in one table forces a cross-product of rows. 4NF requires every non-trivial MVD to have a superkey on the left, so you split independent multivalued facts into separate tables.

</details>

<details>
<summary>Given R(A,B,C) with F = {A -> B, B -> C}, what is the key and which normal form is it in?</summary>

`A` appears only on the left, and `A+ = {A, B, C}`, so `A` is the only candidate key. `A -> B` is fine, but `B -> C` has a non-superkey determinant and non-prime dependent: a transitive dependency, so the table is in 2NF but not 3NF. Decompose into `R1(A, B)` and `R2(B, C)`, which is lossless and dependency-preserving.

</details>

## Related

- [[backend/database-normalization]] for the practical walk-through of anomalies and the first three normal forms
- [[denormalization]] for when and how to break these rules on purpose
- [[keys-and-constraints]] for how candidate keys and UNIQUE constraints implement FDs in SQL
- [[relational-model]] for relations, tuples and the algebra that decomposition and joins rely on
- [[er-modeling]] for getting most of the way to a normalized schema before you write any tables
- [[sql-joins]] for the join behaviour that the lossless-join test depends on
- [[indexing-structures]] for how keys are enforced and accelerated physically
