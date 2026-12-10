---
title: "Vector search in databases"
summary: "How databases store embeddings and find nearest neighbours: exact vs approximate search, HNSW, IVF, PQ and DiskANN, distance metrics, pgvector, dedicated vector databases and hybrid search."
parent: null
order: 130
level: intermediate
tags: [vector, pgvector, ann, search]
updated: 2026-12-09
sources:
  - https://github.com/pgvector/pgvector
  - https://arxiv.org/abs/1603.09320
  - https://github.com/facebookresearch/faiss/wiki
  - https://qdrant.tech/documentation/
  - https://www.postgresql.org/docs/current/textsearch.html
  - https://milvus.io/docs
---

## TL;DR

A **vector database** (or a vector index inside a normal database) stores **embeddings**, which are lists of numbers that represent the meaning of text, images or other data, and answers one question quickly: "which stored vectors are closest to this query vector?". Exact search compares against every row; **approximate nearest neighbour (ANN)** indexes such as HNSW and IVF trade a little recall for orders of magnitude more speed. For most apps under tens of millions of vectors, `pgvector` inside PostgreSQL is enough; dedicated engines pay off at larger scale or with special needs.

## Explained simply

### The problem, before any jargon

Ordinary database searches ask exact questions: "rows where `email = 'x'`" or "orders between two dates". A help-centre search box needs something else. A user types "I forgot my login" and the best article is titled "reset your password". Not one word matches, yet the meaning is the same.

Modern AI models can turn a piece of text (or an image) into a list of numbers so that things with similar meaning get similar numbers. Once you have those lists, "find articles like this question" becomes "find the stored number lists closest to this one". Doing that fast, over millions of rows, is the whole job of a **vector database** or a vector index inside a normal database.

The catch: an ordinary index such as a B-tree sorts values along one line. Closeness across hundreds of numbers at once has no single sort order, so a new kind of index is needed.

### The picture to keep in your head

Picture a huge city map where every document is a house, and houses about similar topics are built near each other.

- Each document's position is its **embedding**: a fixed-length list of numbers (a **vector**) produced by a model. Real models use 384 to 3,072 numbers, but you can think of 2 numbers as map coordinates.
- Your question also gets turned into a vector, so it becomes a point on the same map. Finding similar documents means finding the **k nearest neighbours** (**kNN**) of that point.
- "Near" needs a ruler. That ruler is the **distance metric**. **Cosine distance** looks at the direction from the city centre and ignores how far out a house is; it is the usual choice for text. **Euclidean (L2)** distance is the straight-line distance.
- Walking past every house and measuring is **exact search** (a **flat** scan). It is always correct but slow when the city is huge.
- A smart shortcut that usually finds the closest houses, but might occasionally miss one, is **approximate nearest neighbour** (**ANN**) search. How many of the true closest houses it finds is called **recall**: recall@10 of 0.95 means it finds 9.5 of the real top 10 on average.

The ANN shortcuts in this picture:

- **IVF** splits the city into districts, each with a centre point (a **centroid**). You first find the closest district centres, then only visit houses in those districts.
- **HNSW** builds a road network: a few motorways connecting distant regions, then main roads, then side streets linking every house to its neighbours. You drive down the motorway to the right region and then follow smaller roads, always moving to whichever neighbour is closer to your target.
- **Quantization** replaces each house's precise address with a rough one (fewer bits per number). Comparisons get much cheaper, at a small cost in precision, so you re-check the final few candidates with the full address.

### Step by step: six help articles, one question

Use 2-number embeddings to keep the arithmetic on paper. The query "I forgot my login" embeds to `[0.85, 0.15]`.

| Article | Embedding | Cosine distance to query |
| --- | --- | --- |
| reset your password | [0.90, 0.10] | 0.0020 |
| login help | [0.70, 0.20] | 0.0054 |
| password policy | [0.80, 0.30] | 0.0169 |
| refund request | [0.20, 0.80] | 0.5926 |
| change payment card | [0.15, 0.95] | 0.6748 |
| billing and invoices | [0.10, 0.90] | 0.7185 |

Cosine distance is 1 minus (dot product divided by the two lengths). For the first row: dot = 0.85 x 0.90 + 0.15 x 0.10 = 0.78; lengths are about 0.863 and 0.906; 0.78 / (0.863 x 0.906) is about 0.998, so the distance is about 0.002. Small means similar.

1. **Exact search.** Compute all six distances, sort, keep the top 3: reset your password, login help, password policy. Six distance calculations.
2. **Build an IVF index with 2 lists.** k-means clustering groups the rows into two districts. The account district has centroid `[0.80, 0.20]` (the average of the three password rows); the billing district has centroid `[0.15, 0.88]`.
3. **Search with probes = 1.** Compare the query to the 2 centroids: distance 0.0025 to the account centroid, 0.6638 to the billing one. Visit only the account district.
4. **Scan that district.** Three distance calculations give the same top 3. Total work: 2 + 3 = 5 calculations instead of 6.

Saving one calculation looks silly, but scale it up. With 1,000,000 vectors and 1,000 lists (pgvector's suggestion of rows / 1000), one probe compares against 1,000 centroids plus about 1,000 rows in the chosen list: roughly 2,000 calculations instead of 1,000,000. The risk is visible too: if a relevant article sat in the billing district, probes = 1 would miss it. Raising `probes` checks more districts, which raises recall and costs time. That dial (`probes` for IVF, `ef_search` for HNSW) is the core trade-off of every ANN index.

### Why memory decides so much

A vector of 768 float32 numbers takes 768 x 4 = 3,072 bytes. One million of them is about 3 GB of raw data, before any index. HNSW adds its road network on top, and it needs everything in RAM to be fast; once it spills to disk, every hop becomes a slow random read. That is why quantization (int8, 16-bit `halfvec`, or 1 bit per number) and disk-friendly graphs such as DiskANN exist: they let much bigger collections fit on one machine.

### Filters and keywords complicate it

Real searches add conditions: "nearest articles, but only for tenant 7". If the index first grabs its top 40 candidates and then drops those from other tenants, you may be left with two results, or none. This is **post-filtering**, and the fixes are scanning further (pgvector's iterative scans), separate indexes per tenant, or engines that apply the filter while walking the graph.

Embeddings also blur exact tokens such as error codes or product SKUs. **Hybrid search** runs a keyword search alongside the vector search and merges the two ranked lists.

### Where it lives

You can add vectors to PostgreSQL with the `pgvector` extension and keep them in the same rows as your business data, or run a dedicated engine (Qdrant, Milvus, Weaviate, Pinecone and others) built for very large or heavily filtered workloads. The rule of thumb: start with what you already run, and move when you measure a real limit.

### How you will use this

- Building semantic search or RAG: you store embeddings, pick the metric your embedding model was trained with, and create an HNSW or IVF index.
- Tuning results: if answers miss obvious matches, measure recall against an exact scan before blaming the model.
- Seeing fewer rows than `LIMIT` with a `WHERE` clause: that is the post-filtering problem.
- Planning capacity: multiply vectors x dimensions x 4 bytes, then add index overhead, and check it fits in RAM.
- Users searching for exact codes or names: add keyword search and fuse the results.

## Core idea

This topic is the database-engineering view of vector search: index structures, storage, filtering and operations. For what embeddings are and how RAG pipelines use them, see [[ai-engineering/embeddings]], [[ai-engineering/rag]] and [[ai-engineering/vector-databases]].

### Vectors, embeddings and distance

An **embedding** is a fixed-length array of floats (for example 384, 768, 1024 or 3072 numbers) produced by a model so that similar items land near each other in space. A **vector search** takes a query vector and returns the **k nearest neighbours** (**kNN**) by some **distance metric**.

| Metric | Formula idea | Use when | pgvector operator |
| --- | --- | --- | --- |
| **Euclidean (L2)** | straight-line distance | magnitudes matter, image features | `<->` |
| **Cosine distance** | 1 minus the cosine of the angle | text embeddings, direction matters, not length | `<=>` |
| **Inner product** | dot product (negated for ordering) | normalised vectors, fastest to compute, recommenders | `<#>` |
| **L1 (Manhattan)** | sum of absolute differences | sparse or robust-to-outlier cases | `<+>` |
| **Hamming / Jaccard** | bit differences | binary vectors, hashes | `<~>` / `<%>` |

Rule of thumb: use the metric your embedding model was trained with (the model card says). If vectors are normalised to length 1, cosine and inner product give the same ranking, and inner product is cheaper.

### Exact search and why it does not scale

**Exact kNN** (a **flat** or brute-force scan) computes the distance to every vector. It is 100 percent accurate, needs no index, and is perfectly fine up to roughly 100,000 vectors or when you filter down to a small subset first. Cost grows linearly: 10 million vectors of 768 floats is about 30 GB of raw float32 data, and every query touches all of it.

The **curse of dimensionality** is why classic indexes fail: B-trees order one dimension, and tree structures such as KD-trees degrade to a scan beyond about 20 dimensions. ANN algorithms accept approximate answers to avoid the scan.

### Approximate nearest neighbour (ANN) index types

**Recall** is the share of the true top-k that the index returns (recall@10 of 0.95 means 9.5 of the real 10 neighbours on average). Every ANN index has knobs that trade recall for latency, memory and build time.

#### Flat (no index)

Exact scan. Baseline for measuring recall of other indexes. Best for small data, or when a `WHERE` clause leaves few rows.

#### HNSW (Hierarchical Navigable Small World)

A **graph** index. Each vector is a node linked to nearby nodes; upper layers are sparse "highways" and the bottom layer holds everything. A query enters at the top, greedily hops to closer neighbours, then descends layer by layer.

```mermaid
flowchart TD
  Q["Query vector"] --> L2["Layer 2: few nodes, long hops"]
  L2 --> L1["Layer 1: more nodes"]
  L1 --> L0["Layer 0: all nodes, short hops"]
  L0 --> R["Top-k candidates"]
```

- Parameters: `m` (links per node, default 16 in pgvector), `ef_construction` (build-time search width, default 64), `ef_search` (query-time width; pgvector default 40, named `hnsw.ef_search`).
- Pros: excellent recall and low latency, supports inserts without retraining.
- Cons: large memory (graph plus vectors), slow builds, deletes leave tombstones that need cleanup.
- Use when: you want the best default for read-heavy workloads that fit in RAM.

#### IVF (inverted file), IVFFlat

Cluster the vectors with **k-means** into `lists` **centroids** (cells). A query finds the nearest `probes` centroids and scans only those cells.

- Parameters: `lists` (pgvector suggests rows/1000 up to 1M rows, then sqrt(rows)), `probes` (`ivfflat.probes`, default 1; try sqrt(lists)).
- Pros: small index, fast to build, low memory.
- Cons: needs data present before building (centroids come from the data), recall drops as data drifts, so rebuild periodically; lower recall than HNSW at the same speed.
- Use when: build time or memory is the constraint.

#### Quantization: SQ, PQ, binary

Compression applied to the vectors themselves, usually combined with IVF or a graph.

- **Scalar quantization (SQ)**: store each float as 1 byte (int8) or a half float. 4x (or 2x) smaller, small recall loss. pgvector supports `halfvec` (16-bit) and indexing it.
- **Product quantization (PQ)**: split the vector into sub-vectors and replace each by the id of its nearest codebook entry. 16x to 64x smaller; distances are approximated, so re-rank the top candidates with full vectors. Used in FAISS (IVF-PQ).
- **Binary quantization (BQ)**: one bit per dimension, compared with Hamming distance. 32x smaller and very fast; works best with high-dimensional models, followed by a re-rank step. pgvector has `bit` vectors with expression indexes; Qdrant, Weaviate and others offer built-in BQ.

#### Disk-based graph: DiskANN / Vamana

A graph designed to live on SSD with only compressed vectors in RAM, so one machine can serve billions of vectors cheaply. Available in Microsoft's DiskANN, and in Postgres via extensions such as `pgvectorscale` (StreamingDiskANN) and in several managed services.

#### Other families

- **LSH (locality-sensitive hashing)**: hash similar vectors into the same bucket. Simple, rarely the best today.
- **Tree-based (Annoy)**: forests of random projection trees. Read-only, memory-mapped; used by Spotify originally.
- **ScaNN / SPANN**: Google's anisotropic quantisation, and Microsoft's disk-friendly IVF variant.

| Index | Memory | Build time | Recall at speed | Updates | Typical home |
| --- | --- | --- | --- | --- | --- |
| Flat | raw only | none | 100% | trivial | small data, tests |
| IVFFlat | low | fast | medium | needs periodic rebuild | pgvector, FAISS |
| HNSW | high | slow | high | good | pgvector, Qdrant, Weaviate, Milvus |
| IVF-PQ / SQ / BQ | very low | medium | medium, re-rank to fix | ok | FAISS, Milvus, Qdrant |
| DiskANN | low RAM, uses SSD | slow | high | ok | pgvectorscale, Azure, Milvus |

### Where vectors can live

#### 1. pgvector in PostgreSQL

An extension (`CREATE EXTENSION vector`) adding `vector`, `halfvec`, `sparsevec` and `bit` types, the distance operators above and HNSW and IVFFlat indexes. As of late 2026 the 0.8.x line is current; iterative index scans (added in 0.8.0) fix the classic "filter removed all results" problem by continuing the scan until enough rows pass the filter. Limits to remember: the `vector` type indexes up to 2,000 dimensions (`halfvec` up to 4,000), and a table row is stored with the rest of the data, so you get transactions, joins and backups for free.

#### 2. Other relational and general databases

MySQL 9 has a `VECTOR` type with distance functions (index support is limited and varies by edition), SQLite has `sqlite-vec`, MongoDB Atlas has Vector Search, Elasticsearch/OpenSearch have dense vectors with HNSW (see [[elasticsearch-opensearch]]), Redis has vector sets and a search module, and DuckDB has a VSS extension. Cloud warehouses (BigQuery, Snowflake) offer vector search too.

#### 3. Dedicated vector databases

Built only for vector workloads: **Qdrant**, **Milvus**, **Weaviate**, **Pinecone** (managed only), **Chroma**, **Vespa**, **LanceDB**. They add features such as distributed sharding, built-in quantization, multi-vector and sparse vector support, payload (metadata) indexes and tuned filtered search.

#### 4. Libraries (no server)

**FAISS** (Meta) and **hnswlib**, **ScaNN**, **Annoy** are in-process libraries. Great for batch jobs and prototypes; you build persistence, updates and filtering yourself.

### Filtering, hybrid search and re-ranking

Real queries are rarely "nearest only". They say "nearest among documents where `tenant_id = 7` and `published = true`".

- **Pre-filter**: restrict candidates first, then search. Accurate but can be slow if the ANN structure was not built for it.
- **Post-filter**: search top-k, then drop rows that fail the filter. Fast but can return fewer than k results. This is the classic pgvector pitfall that iterative scans mitigate.
- **Filtered graph traversal**: the engine applies payload filters during traversal (Qdrant, Weaviate and Milvus do this).
- **Partitioning**: one index per tenant or partition, for hard multi-tenancy.

**Hybrid search** combines semantic (vector) matching with lexical (keyword, BM25, Postgres full-text) matching, because embeddings can miss exact tokens such as error codes or product SKUs. Results are fused, commonly with **Reciprocal Rank Fusion (RRF)**: score = sum over lists of 1 / (k + rank), with k around 60. A **re-ranker** (a cross-encoder model) then reorders the top 50 to 100 candidates for precision.

```mermaid
flowchart LR
  Q["Query"] --> E["Embed"]
  Q --> K["Keyword query"]
  E --> V["Vector ANN search"]
  K --> B["BM25 / full-text"]
  V --> F["Fuse with RRF"]
  B --> F
  F --> RR["Re-rank top 50"]
  RR --> OUT["Top 10 results"]
```

### Choosing: pgvector or a dedicated engine

| Factor | pgvector | Dedicated vector DB |
| --- | --- | --- |
| Data size | up to roughly tens of millions of vectors on one big node | hundreds of millions to billions, sharded |
| Transactions and joins with business data | native, same row | sync pipeline needed |
| Ops burden | one system you already run | extra system to deploy, secure, back up |
| Filtering | SQL, any column, planner decides | purpose-built payload indexes |
| Features | HNSW, IVFFlat, halfvec, bit, sparsevec | quantization options, multi-vector, built-in hybrid, multi-tenancy tooling |
| Consistency | ACID | usually eventual |

Start with pgvector if you already use PostgreSQL ([[postgresql]]); move when you measure a real limit.

## Example

### pgvector: schema, HNSW index and a filtered query

```sql
CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE chunks (
  id        bigserial PRIMARY KEY,
  tenant_id int NOT NULL,
  body      text NOT NULL,
  embedding vector(3) NOT NULL   -- 3 dims for the demo; real models use 384 to 3072
);

INSERT INTO chunks (tenant_id, body, embedding) VALUES
  (1, 'reset your password', '[0.9, 0.1, 0.0]'),
  (1, 'billing and invoices', '[0.1, 0.9, 0.1]'),
  (2, 'password policy',       '[0.8, 0.2, 0.1]');

-- Cosine HNSW index. m and ef_construction are build-time quality knobs.
CREATE INDEX chunks_embedding_hnsw
  ON chunks USING hnsw (embedding vector_cosine_ops)
  WITH (m = 16, ef_construction = 64);

-- Query-time recall vs latency knob (default 40)
SET hnsw.ef_search = 100;
-- pgvector 0.8+: keep scanning until the filter finds enough rows
SET hnsw.iterative_scan = relaxed_order;

SELECT id, body, embedding <=> '[0.85, 0.15, 0.0]' AS cosine_distance
FROM chunks
WHERE tenant_id = 1
ORDER BY embedding <=> '[0.85, 0.15, 0.0]'   -- operator must match the index ops class
LIMIT 5;
```

Expected output (distances are approximate):

```text
 id |         body         | cosine_distance
----+----------------------+-----------------
  1 | reset your password  |          0.0017
  2 | billing and invoices |          0.7690
```

Check the plan with `EXPLAIN`: you should see `Index Scan using chunks_embedding_hnsw`. If you see `Seq Scan`, the operator, ops class or `ORDER BY ... LIMIT` form does not match the index.

### Measuring recall against exact search

```python
import psycopg  # pip install "psycopg[binary]"
import os

conn = psycopg.connect(os.environ["DATABASE_URL"])
q = "[0.85, 0.15, 0.0]"

def ids(sql):
    return [r[0] for r in conn.execute(sql, (q,)).fetchall()]

# Exact: disable the index so Postgres does a sequential scan
conn.execute("SET enable_indexscan = off")
exact = ids("SELECT id FROM chunks ORDER BY embedding <=> %s::vector LIMIT 10")

# Approximate: use the HNSW index
conn.execute("SET enable_indexscan = on")
approx = ids("SELECT id FROM chunks ORDER BY embedding <=> %s::vector LIMIT 10")

recall = len(set(exact) & set(approx)) / len(exact)
print(f"recall@10 = {recall:.2f}")   # aim for >= 0.95 on a few hundred sample queries
```

Complexity: exact scan is O(N * d) per query; HNSW is roughly O(log N * d) per query in practice; IVF is about O((lists + N * probes / lists) * d).

### Sizing arithmetic (illustrative)

1 million vectors, 1024 dims, float32: 1,000,000 x 1024 x 4 bytes = about 4.1 GB raw. As `halfvec`: about 2 GB. HNSW with m = 16 adds roughly 16 x 2 x 4 bytes of links per vector plus overhead, so budget around 1.3 to 1.5 times the raw size, and keep it in RAM for good latency. Binary quantization of the same data: about 128 MB.

## Pitfalls

- Using the wrong operator or ops class: an index built with `vector_l2_ops` is ignored by a query using `<=>`. Always match them.
- Building an IVFFlat index on an empty or tiny table: centroids come from the data present, so load data first, then build, and rebuild after large changes.
- Filter plus ANN returning too few rows: post-filtering a top-k removes results. Use iterative scans (pgvector 0.8+), raise `ef_search`, partition by tenant, or choose an engine with filtered traversal.
- Mixing embedding models: vectors from different models (or even versions) live in different spaces and cannot be compared. Store the model name and re-embed everything on a model change.
- Never measuring recall: a fast index with 70 percent recall silently degrades RAG answers. Keep a labelled sample and test recall@k and end-to-end quality.
- Ignoring memory: an HNSW index that does not fit in RAM causes random disk reads and huge latency spikes. Size it, or use halfvec, quantization or DiskANN.
- Building HNSW on a large table with default `maintenance_work_mem`: the build spills and takes hours. Raise `maintenance_work_mem` and `max_parallel_maintenance_workers` for the build.
- Treating vector search as a replacement for keyword search: exact identifiers and rare terms need hybrid search.

> **Note:** Approximate search is non-deterministic across rebuilds. Two identical indexes built at different times can return slightly different top-k lists. Compare quality with recall and task metrics, not by diffing results.

## Revision questions

<details>
<summary>Why not just use a B-tree index for vector similarity search?</summary>

A B-tree orders values along one dimension, but nearness in a 768-dimensional space has no single ordering. Distances are computed across all dimensions, so you need structures built for similarity, such as HNSW graphs or IVF clustering, that return approximate nearest neighbours.

</details>

<details>
<summary>Compare HNSW and IVFFlat. When would you pick each?</summary>

HNSW is a multi-layer proximity graph: high recall at low latency, handles inserts well, but uses more memory and builds slowly. IVFFlat clusters vectors into lists and scans the nearest `probes` lists: smaller and faster to build, but needs data before building, loses recall as data drifts and is generally slower at the same recall. Pick HNSW for read-heavy production search that fits in RAM, IVFFlat when build time or memory dominates.

</details>

<details>
<summary>What is recall in ANN search, and how do you tune it?</summary>

Recall@k is the fraction of the true k nearest neighbours that the approximate index returns, measured against an exact scan. You raise it with query-time knobs (`hnsw.ef_search`, `ivfflat.probes`) at the cost of latency, or with build-time knobs (`m`, `ef_construction`, `lists`) at the cost of memory and build time.

</details>

<details>
<summary>A pgvector query with a WHERE filter returns fewer rows than LIMIT. Why, and how do you fix it?</summary>

The index scan returns the top `ef_search` candidates first, then the filter removes the ones that do not match (post-filtering), leaving few or none. Fixes: enable iterative scans (pgvector 0.8+, `hnsw.iterative_scan`), increase `ef_search`, use partial indexes or partitions per tenant, or use an engine that filters during graph traversal.

</details>

<details>
<summary>What is hybrid search and why is it used?</summary>

It runs semantic vector search and keyword search (BM25 or full-text) and fuses the ranked lists, commonly with Reciprocal Rank Fusion, often followed by a cross-encoder re-ranker. Embeddings capture meaning but can miss exact tokens such as SKUs, error codes or names, and keyword search covers that gap.

</details>

<details>
<summary>When would you choose pgvector over a dedicated vector database?</summary>

When data fits comfortably on one PostgreSQL node (up to tens of millions of vectors), you need transactions and joins with business data, and you want one system to operate. Choose a dedicated engine when you need billions of vectors, horizontal sharding, built-in quantization options or filtering and multi-tenancy features beyond what Postgres provides.

</details>

## Related

- [[ai-engineering/vector-databases]] for the application-level view of vector stores
- [[ai-engineering/embeddings]] for how embeddings are produced and chosen
- [[ai-engineering/rag]] for the retrieval-augmented generation pipeline that consumes this
- [[ai-engineering/advanced-rag]] for hybrid search and re-ranking in depth
- [[postgres-indexes-and-json]] for B-tree, GIN, GiST and BRIN indexes alongside vector indexes
- [[elasticsearch-opensearch]] for dense vectors plus BM25 in a search engine
- [[choosing-a-database]] for deciding between a specialised store and Postgres
