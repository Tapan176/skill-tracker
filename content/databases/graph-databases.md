---
title: "Graph databases and Neo4j"
summary: "Storing data as nodes and relationships: the property graph model, Cypher and GQL, traversals, index-free adjacency, RDF versus property graphs, and when graphs beat joins (and when they do not)."
parent: null
order: 90
level: intermediate
tags: [graph, neo4j, cypher, nosql]
updated: 2026-12-08
sources:
  - https://neo4j.com/docs/getting-started/
  - https://neo4j.com/docs/cypher-manual/current/
  - https://www.iso.org/standard/76120.html
  - https://tinkerpop.apache.org/docs/current/reference/
  - https://www.w3.org/TR/sparql11-query/
---

## TL;DR

A **graph database** stores **nodes** (things) and **relationships** (typed, directed links between them) as first-class data, and queries by walking from node to node. This beats SQL joins when questions are about connections of unknown depth (friends of friends, fraud rings, dependency chains, recommendations). **Neo4j** with the **Cypher** language is the most popular property-graph database; it is a poor fit for bulk analytics over all rows.

## Core idea

### Two graph models

| Model | Building blocks | Query languages | Typical systems | Typical use |
| --- | --- | --- | --- | --- |
| **Property graph** | Nodes with labels and properties; directed, typed relationships with properties | Cypher, openCypher, GQL, Gremlin, SQL/PGQ | Neo4j, Memgraph, Amazon Neptune, JanusGraph, ArangoDB, TigerGraph, Apache AGE (Postgres) | Application data, recommendations, fraud, network and IT topology |
| **RDF (triple store)** | Triples of subject, predicate, object using URIs; **ontologies** with reasoning | SPARQL | Apache Jena, GraphDB, Stardog, Neptune (also) | Linked data, knowledge bases, data integration, semantic web |

In a property graph a **node** has zero or more **labels** (`Person`, `Movie`) and key-value **properties**; a **relationship** has exactly one **type** (`ACTED_IN`), a direction, a start and end node, and properties. RDF is more uniform but more verbose; edges cannot carry properties without extra patterns (RDF-star addresses this).

```mermaid
flowchart LR
  A(("Person: Alice")) -->|"FOLLOWS"| B(("Person: Bob"))
  B -->|"FOLLOWS"| C(("Person: Carol"))
  A -->|"LIKES"| M["Movie: Alien"]
  C -->|"LIKES"| M
```

### Why graphs: joins versus pointers

In a relational database, "friends of friends of friends" needs a self-join on a `friendships` table once per hop. Each join consults an index (O(log n)) and the intermediate result sets can explode. Native graph engines such as Neo4j use **index-free adjacency**: each node record stores direct references to its relationships, so following an edge is a pointer hop whose cost depends on the local neighbourhood, not on the total data size. Deep traversals (4 to 6+ hops) over highly connected data can therefore be orders of magnitude faster than the equivalent chain of joins. That is a design property; measure with your own data, because well-indexed SQL with recursive CTEs handles shallow traversals fine.

Graphs also model **schema flexibility** (new relationship types need no migration) and make some queries natural to express: shortest path, reachability, centrality, community detection.

### Cypher in detail

**Cypher** is a declarative language using ASCII art for patterns: `(a)-[:KNOWS]->(b)`.

| Clause | Purpose |
| --- | --- |
| `MATCH` | Find patterns (`OPTIONAL MATCH` for left-join-like behaviour) |
| `WHERE` | Filter on properties and patterns |
| `RETURN`, `ORDER BY`, `SKIP`, `LIMIT` | Projection and paging |
| `CREATE` | Create nodes and relationships |
| `MERGE` | Match or create (upsert); use with a uniqueness constraint |
| `SET`, `REMOVE`, `DELETE` / `DETACH DELETE` | Modify data |
| `WITH` | Pipe results into the next query part (like a subquery boundary) |
| `UNWIND` | Turn a list into rows |
| `CALL` | Procedures and subqueries, for example graph algorithms |

Variable-length paths: `(a)-[:KNOWS*1..3]->(b)` finds paths of 1 to 3 hops. `shortestPath()` and `allShortestPaths()` find minimal paths. Newer Neo4j versions add **quantified path patterns** (`((x)-[:KNOWS]->(y)){1,3}`) and expose the ISO **GQL** syntax.

**GQL** (ISO/IEC 39075, published 2024) is the first new ISO database language since SQL and standardises property-graph querying, strongly influenced by Cypher. **SQL/PGQ**, part of SQL:2023, lets relational databases query a property graph defined over tables with `GRAPH_TABLE`. **Gremlin** (Apache TinkerPop) is an imperative traversal language (`g.V().has('name','Alice').out('KNOWS')`), supported by Neptune and JanusGraph. **SPARQL** queries RDF.

### Storage and consistency in Neo4j

- Native graph storage: fixed-size records for nodes, relationships and properties linked by IDs, enabling pointer chasing.
- **ACID transactions** with a write-ahead transaction log; default isolation is read committed.
- **Indexes** (range, text, point, full-text, vector) find the starting nodes; traversals do the rest. **Constraints** enforce uniqueness and existence.
- **Editions and versions**: Community (single instance, GPL) and Enterprise (clustering, role-based access, online backup). Neo4j 5.x used semantic versions; from 2025 it moved to calendar versioning (2025.x, 2026.x). Check the current release notes for your version. **Aura** is the managed cloud service.
- Scaling: primary writes go through one leader per database in a cluster (Raft-based), read replicas scale reads, and **Infinigraph** and sharding options exist for very large graphs in newer releases; classic horizontal sharding of a graph is hard because traversals cross partitions.
- **Graph Data Science** library: PageRank, community detection (Louvain), node similarity, shortest paths, embeddings.

### When graphs win and when they do not

| Use case | Why a graph fits |
| --- | --- |
| Social network, "people you may know" | Multi-hop neighbourhood queries |
| Fraud detection | Detect shared devices, addresses, cards across accounts (rings) |
| Recommendation | Collaborative filtering by traversing user, item, user |
| Knowledge graphs and GraphRAG | Entities and relations as context for LLMs, see [[ai-engineering/rag]] |
| IT topology, dependencies, access control | Reachability and impact analysis |
| Supply chain and routing | Paths, constraints |

Avoid a graph store for: simple CRUD with fixed relationships, heavy aggregations over whole tables (use SQL or [[databases/columnar-analytics]]), huge write-heavy event logs, or when you only ever traverse 1 to 2 hops that joins handle well. It is common to keep the primary data in a relational database and project a graph for the relationship-heavy queries.

```mermaid
flowchart TD
  Q["Question about connections?"] -->|"no"| R["Use relational or document DB"]
  Q -->|"yes"| D["Depth known and small, 1 or 2 hops?"]
  D -->|"yes"| J["SQL joins or recursive CTE are fine"]
  D -->|"no, variable or deep"| G["Graph database"]
  G --> S["Strict ontology or reasoning?"]
  S -->|"yes"| RDF["RDF store and SPARQL"]
  S -->|"no"| PG["Property graph: Neo4j, Neptune, Memgraph"]
```

## Explained simply

Think of a corkboard with photos (nodes) and coloured strings (relationships). Questions such as "who do Alice's friends know that Alice does not?" are answered by putting your finger on Alice and following the strings outward. A relational database instead keeps the photos in one table and a long list of pairs ("Alice-Bob", "Bob-Carol") in another, and for every step you have to look up the list again. With a few strings the list is fine; with a web of millions of strings and a question that goes six steps out, following strings directly is much quicker.

## Example

### 1. Build a small graph and query it (Cypher)

```cypher
// Create nodes and relationships. MERGE avoids duplicates.
MERGE (a:Person {name: "Alice"})
MERGE (b:Person {name: "Bob"})
MERGE (c:Person {name: "Carol"})
MERGE (m:Movie  {title: "Alien"})
MERGE (a)-[:FOLLOWS]->(b)
MERGE (b)-[:FOLLOWS]->(c)
MERGE (a)-[:LIKES {rating: 5}]->(m)
MERGE (c)-[:LIKES {rating: 4}]->(m);

// Friends of friends that Alice does not follow yet
MATCH (a:Person {name: "Alice"})-[:FOLLOWS*2]->(fof:Person)
WHERE NOT (a)-[:FOLLOWS]->(fof) AND fof <> a
RETURN fof.name AS suggestion;
// Expected: one row: "Carol"
```

### 2. Recommendation and shortest path

```cypher
// Movies liked by people Alice follows, that Alice has not liked, ranked by count
MATCH (a:Person {name: "Alice"})-[:FOLLOWS]->(:Person)-[:LIKES]->(m:Movie)
WHERE NOT (a)-[:LIKES]->(m)
RETURN m.title, count(*) AS votes
ORDER BY votes DESC LIMIT 10;

// Shortest path between two people, at most 6 hops
MATCH p = shortestPath((x:Person {name:"Alice"})-[:FOLLOWS*..6]-(y:Person {name:"Carol"}))
RETURN length(p) AS hops, [n IN nodes(p) | n.name] AS route;
// Expected: hops = 2, route = ["Alice","Bob","Carol"]
```

Add a uniqueness constraint so `MERGE` is safe and fast:

```cypher
CREATE CONSTRAINT person_name IF NOT EXISTS
FOR (p:Person) REQUIRE p.name IS UNIQUE;
```

### 3. Same question in SQL (for comparison)

```sql
-- Friends of friends with a recursive CTE (Postgres). Works, but gets heavy at depth.
WITH RECURSIVE reach(person_id, depth) AS (
  SELECT followee_id, 1 FROM follows WHERE follower_id = 1
  UNION
  SELECT f.followee_id, r.depth + 1
  FROM reach r JOIN follows f ON f.follower_id = r.person_id
  WHERE r.depth < 3
)
SELECT DISTINCT person_id FROM reach WHERE depth = 2;
```

Complexity: both approaches visit the same reachable subgraph; the graph engine avoids repeated index lookups per hop, so its edge is a constant-factor and memory-layout advantage that matters most for deep or highly connected traversals.

### 4. Python driver

```python
from neo4j import GraphDatabase
import os

driver = GraphDatabase.driver(os.environ["NEO4J_URI"],
                              auth=(os.environ["NEO4J_USER"], os.environ["NEO4J_PASSWORD"]))
with driver.session() as s:
    rows = s.run("MATCH (p:Person {name:$n})-[:FOLLOWS]->(q) RETURN q.name AS name", n="Alice")
    print([r["name"] for r in rows])  # parameters ($n) avoid injection and enable plan caching
```

## Pitfalls

- **Modelling everything as a graph.** If you never traverse relationships, you gain nothing and lose tooling and maturity.
- **Unbounded variable-length paths** (`*` with no upper bound) can explode combinatorially; always cap depth.
- **Supernodes.** A node with millions of relationships (a celebrity, a country) makes traversals through it slow; add intermediate nodes, filter by relationship type and direction, or avoid traversing through them.
- **Missing indexes and constraints.** `MATCH (p:Person {email: ...})` scans all `Person` nodes without an index; always index the lookup properties.
- **String-building queries.** Use parameters to avoid Cypher injection.
- **Expecting easy horizontal write scaling.** Partitioning a connected graph cuts edges; plan capacity and consider read replicas.
- **Putting large blobs or time series in properties.** Keep them in object storage or a suitable database.
- **Relationship direction confusion.** Relationships are stored directed but can be traversed either way; model direction for meaning, query without an arrow when direction does not matter.

> **Note:** "Graph database" says nothing about distribution guarantees; Neo4j, Neptune, JanusGraph and TigerGraph have very different scaling, consistency and licensing. Pick by workload size and query language needs.

## Revision questions

<details>
<summary>What is the property graph model?</summary>

Data is nodes with labels and key-value properties, connected by directed relationships that have a type and can also carry properties. Both nodes and relationships are first-class, stored and indexed as such.

</details>

<details>
<summary>What is index-free adjacency and why does it speed up traversals?</summary>

Each node stores direct references to its adjacent relationships, so following an edge is a pointer lookup independent of total graph size. Relational joins repeat index lookups per hop and build large intermediate results, so deep traversals favour native graph storage.

</details>

<details>
<summary>When would you choose a relational database over a graph database for connected data?</summary>

When relationships are shallow (1 to 2 hops), fixed and well-served by foreign keys and indexes, when you need heavy aggregations or reporting over the whole dataset, or when operational maturity and ecosystem matter more. Recursive CTEs cover moderate-depth cases.

</details>

<details>
<summary>How do property graphs differ from RDF?</summary>

Property graphs attach labels and properties to nodes and relationships and are queried with Cypher, GQL or Gremlin; they suit application data. RDF stores subject-predicate-object triples identified by URIs, supports ontologies and reasoning, and is queried with SPARQL; it suits data integration and knowledge bases.

</details>

<details>
<summary>What is MERGE in Cypher and what problem can it cause?</summary>

MERGE matches a pattern or creates it if absent, acting like an upsert. Without a uniqueness constraint it can create duplicates under concurrency and can be slow; merging a whole pattern when only part exists can create unintended extra nodes, so merge nodes first, then relationships.

</details>

## Related

- [[databases/choosing-a-database]] for placing graph stores against other engines
- [[backend/nosql]] for the NoSQL families, including graph
- [[databases/postgresql]] for recursive CTEs and Apache AGE as a graph-in-Postgres option
- [[ai-engineering/rag]] and [[ai-engineering/advanced-rag]] for knowledge-graph-enhanced retrieval
- [[dsa/graphs-basics]] and [[dsa/shortest-paths]] for the algorithms underneath
- [[system-design/design-news-feed]] for a social graph in a design problem
