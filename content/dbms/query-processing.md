---
title: "Query processing and optimization"
summary: "How a SQL string becomes results: parsing, logical and physical plans, rule-based and cost-based optimization, statistics and cardinality estimation, access paths, join algorithms, execution models, and reading EXPLAIN output."
parent: null
order: 100
level: advanced
tags: [dbms, query-optimizer, joins, explain]
updated: 2026-12-09
sources:
  - https://www.postgresql.org/docs/current/planner-optimizer.html
  - https://www.postgresql.org/docs/current/using-explain.html
  - https://www.postgresql.org/docs/current/planner-stats.html
  - https://dev.mysql.com/doc/refman/8.4/en/execution-plan-information.html
  - https://dl.acm.org/doi/10.1145/582095.582099
---

## TL;DR

SQL is **declarative**: you say what you want, and the **query processor** decides how. It parses the text, converts it to a **logical plan** (relational algebra), rewrites it, then a **cost-based optimizer** uses table statistics to pick the cheapest **physical plan** (access paths, join order and join algorithms), which an executor runs. When a query is slow, the cause is usually a bad estimate or a missing index, and `EXPLAIN` shows you which.

## Explained simply

### The problem, before any jargon

When you write `SELECT ... FROM customers JOIN orders ... WHERE ...`, you describe the rows you want, not how to find them. That is what **declarative** means. Somebody still has to decide the "how": which table to read first, whether to use an index or read every page, and how to match customers to their orders. For one query there can be thousands of valid ways to do this, and the fastest can be a million times quicker than the slowest. The part of the database that makes this decision and then carries it out is the **query processor**. When a query that "should be fast" takes minutes, the cause is almost always a bad decision here, and the tool that shows you the decision is `EXPLAIN`.

### The picture to keep in your head

Think of a travel agent. You say "get me from Lisbon to Rome, cheaply". You do not name flights.

- First the agent checks that your request makes sense: the cities exist, the date is a real date. In the database this is **parsing** (is the SQL grammatically valid?) and **analysis** or binding (do these tables and columns exist, and are you allowed to read them?).
- Then the agent writes down the request in a standard form: "a trip from A to B". The database turns your SQL into a **logical plan**: a tree of basic operations such as filter, join, group and sort, saying what must be computed but not how.
- The agent tidies the request with rules that are always sensible, such as "drop the airports you said you will not use before searching". This is **rewriting**: for example, applying a `WHERE` filter as early as possible so later steps handle fewer rows.
- Next the agent lists real itineraries (direct, via Madrid, via Paris) and prices each using a price list. Each concrete itinerary is a **physical plan**: it fixes which index or scan to use for each table, the order of joins and the join method. The price list is the **statistics**: stored facts about your data, such as how many rows a table has and how common each value is. The price estimate for a plan is its **cost**, and the part that chooses the cheapest plan is the **cost-based optimizer**.
- Finally the trip is booked and taken. The **executor** runs the chosen plan and hands back rows.

Where the analogy matters most: if the price list is out of date, the "cheapest" itinerary can be terrible. In databases, stale or misleading statistics are the number one cause of slow plans.

### Step by step: choosing how to join two tables

Query: German customers and their orders since 1 January 2026.

```sql
SELECT c.name, sum(o.total)
FROM customers c JOIN orders o ON o.customer_id = c.id
WHERE c.country = 'DE' AND o.created_at >= date '2026-01-01'
GROUP BY c.name;
```

1. **Estimate the customers side.** Statistics say `customers` has 30,000 rows and that `'DE'` makes up 8% of them. Estimate: 30,000 x 0.08 = 2,400 rows. The fraction of rows that pass a filter is called **selectivity** (here 0.08), and the estimated row count is the **cardinality**.
2. **Estimate the orders side.** A histogram (a summary of how dates are spread) suggests about 300,000 orders since the start of 2026.
3. **Price a naive nested loop join.** For each of the 2,400 customers, scan all 300,000 recent orders looking for matches: 2,400 x 300,000 = 720,000,000 comparisons. Far too slow.
4. **Price an index nested loop.** If `orders.customer_id` had an index, each customer would need one quick index lookup instead of a full scan. That is good when the outer side is small.
5. **Price a hash join.** Put the 2,400 customers into an in-memory lookup table keyed by `id` (the **build** phase), then read the 300,000 orders once and look up each `customer_id` (the **probe** phase). About 2,400 + 300,000 = 302,400 row operations.
6. **Pick the cheapest.** The optimizer chooses the hash join, then groups the result by name.
7. **Check with EXPLAIN ANALYZE.** The real run found 2,511 German customers (estimate 2,400) and 301,502 orders (estimate 300,000). Estimates match reality, so the plan is sound.

| Join method | Rough work | Good when |
| --- | --- | --- |
| Nested loop, no index | 2,400 x 300,000 = 720 million | One side is tiny |
| Index nested loop | 2,400 index lookups | Small outer side, inner side indexed |
| Hash join | about 302,400 | Large inputs, equality condition |

### What goes wrong: a bad estimate

Now the query `WHERE city = 'Berlin' AND zip = '10115'`. The optimizer multiplies the two selectivities as if city and zip were unrelated. This shortcut is the **independence assumption**. But every row with zip 10115 is in Berlin, so the second condition removes almost nothing. The optimizer estimates 3 rows; reality is 4,200. Believing "3 rows", it picks a nested loop that would be fine for 3 rows and painful for 4,200. The fix is not a hint: tell the database the columns are related with `CREATE STATISTICS` on both columns and run `ANALYZE` so the estimate becomes close to 4,200.

### The three join methods in one sentence each

- **Nested loop**: for each row on one side, look for matches on the other side; great with a small outer side and an index, awful with two big sides.
- **Hash join**: build a lookup table from the smaller side, then stream the bigger side past it; the default for large equality joins, and it slows down if the lookup table does not fit in memory and spills to disk.
- **Sort-merge join**: sort both sides on the join key and walk them together like zipping two sorted lists; best when inputs are already sorted, for example by an index.

### How the executor moves rows

Most databases run the plan as a tree where each step asks the step below it for "the next row". Filters and simple joins can pass rows along as they arrive. Some steps cannot: a sort must see every row before it outputs the first one, and a hash join must finish building its lookup table before probing. These are **blocking** steps, and they are where memory runs out and work spills to disk.

### How you will use this

- A query is slow: run `EXPLAIN ANALYZE` and compare estimated rows with actual rows on each step. A large gap points at statistics.
- You see `Seq Scan` (read every page) on a big table with a selective filter: an index is missing or your `WHERE` hides the column (for example `year(created_at) = 2026`).
- You see `Nested Loop` with a large outer side: the optimizer probably underestimated a row count.
- After loading lots of data: run `ANALYZE` so statistics are fresh.
- Reading plan output: start from the most indented lines, which run first, and work upward.

## Core idea

### The pipeline

```mermaid
flowchart LR
  S["SQL text"] --> P["Parser<br/>syntax check"]
  P --> A["Analyzer / binder<br/>names, types, permissions"]
  A --> L["Logical plan<br/>relational algebra"]
  L --> R["Rewriter<br/>rule-based transforms"]
  R --> O["Cost-based optimizer<br/>enumerate and cost plans"]
  O --> X["Physical plan"]
  X --> E["Executor"]
  ST["Statistics catalog"] --> O
  E --> OUT["Result rows"]
```

1. **Parsing**: a lexer and grammar turn the string into a **parse tree**; syntax errors are caught here.
2. **Analysis (binding)**: resolve table and column names against the catalog, check types and permissions, expand `*`, resolve views by inlining their definitions.
3. **Logical plan**: a tree of **relational algebra** operators: selection (sigma, WHERE), projection (pi), join, aggregation, sort, set operations. The logical plan says what, not how.
4. **Rewrite and heuristic optimisation**: apply transformations that are almost always beneficial.
5. **Cost-based optimisation**: choose among alternative physical plans by estimated cost.
6. **Execution**: the executor interprets or compiles the plan and returns rows.

### Logical optimisation (rewrite rules)

These equivalence rules do not need statistics:

- **Selection pushdown**: apply filters as early as possible so later operators see fewer rows. `sigma(R JOIN S)` with a predicate only on R becomes `sigma(R) JOIN S`.
- **Projection pushdown**: drop unused columns early to reduce row width (essential for columnar storage; see [[oltp-olap]]).
- **Constant folding and simplification**: `WHERE 1 = 1 AND x > 2 + 3` becomes `x > 5`.
- **Predicate transitivity**: from `a = b AND b = 5` infer `a = 5`, enabling index use on both tables.
- **Subquery unnesting (decorrelation)**: turn `WHERE id IN (SELECT ...)` or correlated `EXISTS` into semi-joins and anti-joins, which have efficient join algorithms.
- **View merging**: flatten view or CTE bodies into the outer query (PostgreSQL 12+ inlines non-recursive CTEs referenced once unless `MATERIALIZED` is given).
- **Join commutativity and associativity**: `R JOIN S = S JOIN R` and `(R JOIN S) JOIN T = R JOIN (S JOIN T)`. These are what make join ordering a search problem.
- **Outer-join simplification**: if a WHERE predicate rejects NULLs from the inner side, a LEFT JOIN is equivalent to an INNER JOIN, freeing reordering.

### Statistics and cardinality estimation

The optimiser cannot run every plan, so it **estimates** the **cardinality** (row count) of every intermediate result. These estimates come from **statistics** collected by `ANALYZE` (PostgreSQL), `ANALYZE TABLE` (MySQL), `UPDATE STATISTICS` (SQL Server), `DBMS_STATS` (Oracle):

- Table row count and page count.
- Per column: number of distinct values (**NDV**), fraction of NULLs, average width.
- **Most common values (MCV)** with their frequencies.
- **Histograms**: equi-depth (equal-height) buckets so range selectivity can be estimated.
- Correlation between physical order and column order (affects index scan cost).
- **Extended statistics** for correlated columns (PostgreSQL `CREATE STATISTICS ... (dependencies, ndistinct, mcv)`; SQL Server multi-column stats; MySQL histograms).

**Selectivity** is the fraction of rows passing a predicate. Rules under the **independence assumption**:

- `col = const`: about `1 / NDV` (or the MCV frequency if the value is common).
- `col > const`: from the histogram.
- `A AND B`: `sel(A) * sel(B)`.
- `A OR B`: `sel(A) + sel(B) - sel(A) * sel(B)`.
- Join `R.a = S.b`: `|R| * |S| / max(NDV(R.a), NDV(S.b))`.

The independence assumption is the classic source of bad plans: `city = 'Paris' AND country = 'France'` is not 1/NDV(city) times 1/NDV(country); the second predicate is redundant. Errors multiply through a join tree, and estimates can be off by orders of magnitude on deep joins. Studies of real benchmarks (the Join Order Benchmark) show estimation errors, not cost-model errors, dominate bad plans.

### The cost model

Each physical operator has a formula combining I/O, CPU and sometimes memory or network. PostgreSQL costs are in abstract units: `seq_page_cost = 1.0`, `random_page_cost = 4.0` (often lowered to about 1.1 for SSDs), `cpu_tuple_cost = 0.01`, `cpu_index_tuple_cost = 0.005`, `cpu_operator_cost = 0.0025`. The plan's total cost is the sum over operators. Costs are only comparable inside one engine.

### Access paths (how to read one table)

| Path | What it does | Best when |
| --- | --- | --- |
| **Sequential (full) scan** | Read every page in order | Few rows filtered out, small tables, no usable index |
| **Index scan** | Walk the index, fetch each matching row from the table | Highly selective predicate (few rows) |
| **Index-only scan** | Answer from the index alone (covering) | All needed columns are in the index |
| **Bitmap index scan** (PostgreSQL) | Build a bitmap of matching pages, read pages in physical order | Moderate selectivity, or combining multiple indexes with AND/OR |
| **Index range scan** | Follow leaf links between two bounds | Range and `ORDER BY` on the index key |
| **Parallel seq scan** | Several workers scan block ranges | Large tables, analytics |

Rule of thumb: an index scan wins below roughly 1 to 10% selectivity on a heap table; above that, random I/O makes a sequential scan cheaper. See [[indexing-structures]].

### Join algorithms

A **join** combines rows of two inputs on a condition. Call the inputs **outer** (driving) and **inner**. These are the core algorithms; the optimiser picks per join.

#### Nested loop join (NLJ)

For each row of the outer, scan the inner for matches.

- **Naive (tuple) NLJ**: cost about `|R| * |S|` row comparisons, `pages(R) + |R| * pages(S)` I/Os. Terrible unless one side is tiny.
- **Index nested loop join**: for each outer row, probe an index on the inner join column. Cost about `|R| * log(|S|)`. Excellent when the outer is small and the inner is indexed (typical OLTP lookup `orders JOIN customers ON ...` filtered to a few orders).
- **Block nested loop**: read the outer in blocks of B pages and scan the inner once per block: `pages(R) + ceil(pages(R) / (B - 2)) * pages(S)` I/Os. Used by MySQL before 8.0.18 when no index existed.
- Supports any join condition (non-equality, theta joins).

#### Hash join

Equality joins only. **Build phase**: scan the smaller input and build an in-memory hash table on the join key. **Probe phase**: scan the larger input, hash each key and look up matches.

- Cost: about `pages(R) + pages(S)` I/Os if the hash table fits in memory (`work_mem` in PostgreSQL), and O(|R| + |S|) CPU.
- If it does not fit, **grace hash join** (partition both inputs by hash into disk partitions, then join partition pairs) or **hybrid hash join** (keep partition 0 in memory) costs about `3 * (pages(R) + pages(S))`. PostgreSQL uses multiple **batches**; "Batches: 4" in EXPLAIN means it spilled.
- No ordering requirement, no index needed. The workhorse of analytics. MySQL added hash join in 8.0.18.

#### Sort-merge join

Sort both inputs on the join key (unless already sorted, for example from an index or earlier merge join), then walk both in lock step, merging matches.

- Cost: sorting cost (about `2 * pages * ceil(log_(B-1)(pages / B))` for external merge sort) plus one pass over each.
- Handles equality and also range-style conditions with care, and the output is **sorted**, which helps later `ORDER BY`, `GROUP BY`, or merge joins (an "interesting order"). Good when inputs are very large and already sorted, or memory is too small for hashing.
- Poor if one key has huge duplicate runs (needs backtracking).

#### Other join variants

- **Semi-join**: return outer rows with at least one match (`EXISTS`, `IN`), emitting each outer row once. **Anti-join**: return outer rows with no match (`NOT EXISTS`).
- **Outer joins** (left, right, full) are implemented by the same algorithms with NULL padding; full outer joins need hash or merge, not nested loop.
- **Cross join** (Cartesian product): nested loop.
- **Lateral join / correlated apply**: re-evaluate the inner per outer row (a nested loop with parameter pushdown).
- **Distributed joins**: broadcast the small side or shuffle both on the join key, see [[distributed-databases]].

| Algorithm | Join conditions | Needs | Typical cost | Best for |
| --- | --- | --- | --- | --- |
| Index nested loop | Any, index on inner key | Index on inner | |outer| x log |inner| | Small outer, indexed inner (OLTP) |
| Block nested loop | Any | None | Quadratic-ish | Tiny inputs, theta joins |
| Hash join | Equality | Memory for build side | Linear | Large unsorted equi-joins, analytics |
| Sort-merge | Equality (and ordered ranges) | Sorted inputs | Sort cost plus linear | Pre-sorted or huge inputs, ordered output |

### Join ordering

For n tables there are `(2n-2)! / (n-1)!` bushy join trees (about 17 billion for 10 tables), so optimisers do not enumerate blindly:

- **Dynamic programming** (System R, Selinger 1979): find the best plan for every subset of tables, building up from single tables, keeping the cheapest plan per subset and per "interesting order". PostgreSQL does this up to `join_collapse_limit` (default 8) and uses the **genetic query optimiser (GEQO)** when `geqo_threshold` (12) relations are exceeded.
- **Left-deep trees**: restrict to plans where the inner of every join is a base table (enables pipelining and index nested loops). **Bushy trees** allow joining intermediate results with each other and can be better for parallel or distributed execution.
- **Greedy / heuristic** and **randomised** search for very large queries; modern engines (Cascades, Volcano frameworks used by SQL Server, CockroachDB, Calcite, Greenplum Orca) use a **memo** structure with transformation and implementation rules and branch-and-bound pruning.

### Rule-based vs cost-based optimisation

A **rule-based optimiser (RBO)** applies a fixed ranking of access paths ("index beats full scan") regardless of data; Oracle used it historically until 10g. A **cost-based optimiser (CBO)** estimates cost with statistics and is now standard. Practical hybrid: heuristic rewrite first, cost-based choice second. **Adaptive** and learned approaches exist: Oracle adaptive plans, SQL Server adaptive joins and Query Store plan forcing, and PostgreSQL extensions such as `pg_hint_plan`. MySQL offers optimizer hints (`/*+ JOIN_ORDER(...) */`, index hints).

### Execution models

How operators pass rows:

- **Iterator (Volcano) model**: every operator implements `open()`, `next()`, `close()`; the root pulls rows one at a time through the tree. Simple and pipelined; one virtual call per row per operator is slow for large analytic scans.
- **Materialisation model**: each operator processes all its input and returns the full result; low call overhead but memory-heavy (used in some in-memory OLTP engines).
- **Vectorised model**: `next()` returns a batch of about 1,000 values in column-wise arrays, using CPU caches and SIMD (DuckDB, ClickHouse, Snowflake, Velox).
- **Compiled (code-generation)**: the plan is compiled to machine code via LLVM or generated source (HyPer, PostgreSQL JIT for expressions, Spark whole-stage codegen).

**Pipelining vs blocking**: filters, projections and nested loops stream; sorts, hash-join builds and hash aggregates are **pipeline breakers** that must consume all input first. **Parallel query** splits scans and joins across worker processes with gather/exchange operators.

### Reading EXPLAIN

`EXPLAIN` shows the chosen plan with estimates; `EXPLAIN ANALYZE` actually runs it and adds real timings and row counts. Read it **bottom-up and inside-out**: the most indented, deepest nodes execute first and feed their parents.

Things to look for:

- **Estimate versus actual**: `rows=50` estimated but `actual rows=900000` signals bad statistics. This is the number one diagnostic.
- **Scan type** on large tables: unexpected `Seq Scan` with a selective filter implies a missing or unusable index.
- **Join type and order**: a `Nested Loop` with a large outer and a seq-scanned inner is a classic disaster.
- **Rows Removed by Filter**: huge removal means the index did not cover the predicate.
- **Sort Method: external merge Disk**: sort spilled; raise `work_mem` or add an index.
- **Hash `Batches > 1`**: join spilled to disk.
- **Loops**: actual time and rows are per loop; multiply by `loops`.
- **Buffers** (`EXPLAIN (ANALYZE, BUFFERS)`): shared hit versus read shows cache versus disk.

MySQL: `EXPLAIN` columns `type` (`const`, `eq_ref`, `ref`, `range`, `index`, `ALL`, best to worst), `key`, `rows`, `Extra` (`Using index` = covering, `Using filesort`, `Using temporary`); `EXPLAIN ANALYZE` (8.0.18+) gives tree output with actual timings. SQL Server uses graphical plans and `SET STATISTICS IO ON`.

## Example

### 1. Reading a PostgreSQL plan

```sql
EXPLAIN (ANALYZE, BUFFERS)
SELECT c.name, sum(o.total)
FROM customers c
JOIN orders o ON o.customer_id = c.id
WHERE c.country = 'DE' AND o.created_at >= date '2026-01-01'
GROUP BY c.name;
```

A typical (illustrative) output:

```text
HashAggregate  (cost=5210.1..5260.4 rows=2000 width=40) (actual time=48.2..49.0 rows=1873 loops=1)
  Group Key: c.name
  ->  Hash Join  (cost=410.0..4980.3 rows=45000 width=18) (actual time=3.9..35.1 rows=47210 loops=1)
        Hash Cond: (o.customer_id = c.id)
        ->  Index Scan using idx_orders_created on orders o
              (cost=0.43..4200.0 rows=300000 width=14) (actual rows=301502 loops=1)
              Index Cond: (created_at >= '2026-01-01'::date)
        ->  Hash  (cost=380.0..380.0 rows=2400 width=30) (actual rows=2511 loops=1)
              Buckets: 4096  Batches: 1  Memory Usage: 190kB
              ->  Seq Scan on customers c  (cost=0.00..380.0 rows=2400 width=30)
                    Filter: (country = 'DE'::text)
                    Rows Removed by Filter: 27489
Execution Time: 49.6 ms
```

Reading it: the innermost nodes run first. `customers` is scanned sequentially, filtered to 2,511 German customers (estimate 2,400, close), and loaded into a hash table (`Batches: 1`, so it fit in memory). `orders` rows are streamed from an index on `created_at` and probed against the hash table. Aggregation runs last. Estimates match actuals, so there is nothing to fix; if `orders` showed `rows=300` estimated and 300,000 actual, run `ANALYZE` or create extended statistics.

### 2. Fixing a bad estimate from correlated columns

```sql
-- city and zip are strongly correlated; independence underestimates matches
EXPLAIN SELECT * FROM addresses WHERE city = 'Berlin' AND zip = '10115';
-- Index Scan ... (rows=3) actual rows=4200  -> planner picked a nested loop wrongly

CREATE STATISTICS addr_city_zip (dependencies, ndistinct, mcv) ON city, zip FROM addresses;
ANALYZE addresses;
EXPLAIN SELECT * FROM addresses WHERE city = 'Berlin' AND zip = '10115';
-- estimate now close to 4200; the planner can choose a hash join
```

### 3. Hash join in Python and TypeScript (build and probe)

```python
from collections import defaultdict

def hash_join(small, large, small_key, large_key):
    table = defaultdict(list)
    for r in small:                       # build: O(|small|), memory = size of small side
        table[r[small_key]].append(r)
    for l in large:                       # probe: O(|large|) with O(1) expected lookups
        for s in table.get(l[large_key], []):
            yield {**s, **l}

customers = [{"cid": 1, "name": "Ada"}, {"cid": 2, "name": "Lin"}]
orders = [{"oid": 10, "cid": 1}, {"oid": 11, "cid": 1}, {"oid": 12, "cid": 3}]
print(list(hash_join(customers, orders, "cid", "cid")))
# [{'cid': 1, 'name': 'Ada', 'oid': 10}, {'cid': 1, 'name': 'Ada', 'oid': 11}]
```

```ts
type Row = Record<string, string | number>;

function* hashJoin(small: Row[], large: Row[], sk: string, lk: string): Generator<Row> {
  const table = new Map<string | number, Row[]>();
  for (const r of small) {                     // build phase
    const bucket = table.get(r[sk]) ?? [];
    bucket.push(r);
    table.set(r[sk], bucket);
  }
  for (const l of large) {                     // probe phase
    for (const s of table.get(l[lk]) ?? []) yield { ...s, ...l };
  }
}
```

Complexity: O(|R| + |S|) time and O(min(|R|, |S|)) memory; a nested loop would be O(|R| x |S|) and a sort-merge join O(|R| log |R| + |S| log |S|) plus the merge.

## Pitfalls

- **Stale or missing statistics**: after a big load run `ANALYZE`. Autovacuum (PostgreSQL) analyses only when about 10% of rows changed by default, which is too lax for huge tables; tune per table.
- **Blaming the optimiser first**: confirm estimate versus actual rows before touching hints. Fix statistics, add indexes or rewrite the query before forcing plans.
- **Non-sargable predicates**: `WHERE year(created_at) = 2026` or `WHERE col + 1 = 5` hides the column from indexes. Rewrite as a range: `created_at >= '2026-01-01' AND created_at < '2027-01-01'`.
- **Parameter sniffing and generic plans**: prepared statements may reuse a plan built for an atypical parameter value (SQL Server parameter sniffing; PostgreSQL switches between custom and generic plans via `plan_cache_mode`).
- **`SELECT *` and wide rows** defeat covering indexes and increase sort and hash memory.
- **OR and implicit conversions**: `OR` across columns may need a bitmap OR or a UNION rewrite; comparing a `varchar` column to a number or mismatched collation can disable an index.
- **Mistaking cost for time**: cost units are not milliseconds; compare plans of the same query on the same engine only.
- **Over-using hints**: they freeze a plan that may be wrong after data growth.

> **Note:** `EXPLAIN ANALYZE` really executes the statement, including `INSERT`, `UPDATE` and `DELETE`. Wrap data-modifying statements in a transaction and `ROLLBACK`.

## Revision questions

<details>
<summary>Walk through what happens between sending a SQL query and getting rows back.</summary>

The parser checks syntax and builds a parse tree; the analyzer resolves names, types and permissions; the query is turned into a logical relational-algebra plan and rewritten (predicate pushdown, subquery unnesting, view merging); the cost-based optimiser enumerates physical plans (access paths, join order, join algorithms), costs them with catalog statistics and picks the cheapest; the executor then runs the plan, pulling rows through operators and returning them to the client.

</details>

<details>
<summary>Compare nested loop, hash and sort-merge joins. When does the optimiser pick each?</summary>

Nested loop (ideally index nested loop) is best when the outer side is small and the inner has an index on the join key, or for non-equi conditions. Hash join suits large unsorted equi-joins: build a hash table on the smaller input, probe with the other, linear cost if it fits in memory. Sort-merge is best when inputs are already sorted (index or earlier sort), very large, or when sorted output is needed downstream.

</details>

<details>
<summary>How does the optimiser estimate cardinality, and why do estimates go wrong?</summary>

From per-column statistics: row counts, distinct counts, most common values and histograms; selectivities of predicates are combined assuming independence and uniformity. It fails with correlated columns, skewed data not captured by MCVs, stale statistics, expressions and functions it cannot estimate, and multi-join chains where errors compound. Fixes: fresh ANALYZE, bigger statistics targets, extended multi-column statistics, or query rewrites.

</details>

<details>
<summary>What is the difference between a logical and a physical plan?</summary>

A logical plan is a tree of relational-algebra operators describing what is computed, independent of algorithms. A physical plan fixes how: which scan or index per table, which join algorithm and order, whether to sort or hash for aggregation, and parallelism. The optimiser maps one logical plan to many physical alternatives and picks the cheapest.

</details>

<details>
<summary>An EXPLAIN ANALYZE shows estimated rows=10 but actual rows=2,000,000 on a join input. What do you do?</summary>

The estimate is wrong, which probably led to a poor join choice such as a nested loop over a large input. Check that statistics are fresh (`ANALYZE`), look for correlated predicates and add extended statistics, raise the column's statistics target for skewed columns, and check for expressions that hide selectivity. Only after that consider rewriting the query or applying a hint.

</details>

<details>
<summary>Why does join ordering matter and how do optimisers cope with its search space?</summary>

Joining the most selective tables first keeps intermediate results small, and the cost can differ by orders of magnitude. The number of join trees explodes with the number of tables, so optimisers use dynamic programming over subsets (System R style, with interesting orders), restrict to left-deep trees, switch to genetic or greedy search past a threshold, and in modern engines use a memo with rule-based transformations and pruning (Cascades).

</details>

## Related

- [[indexing-structures]] for the access paths the optimiser chooses between
- [[sql-joins]] for join semantics (inner, outer, semi, anti) that the algorithms implement
- [[storage-and-pages]] for the page and buffer pool costs behind the cost model
- [[backend/sql-indexes-queries]] for practical query tuning checklists
- [[distributed-databases]] for how joins and plans change across nodes
- [[oltp-olap]] for vectorised and columnar execution
- [[concurrency-control]] for how running plans interact with locks and MVCC
