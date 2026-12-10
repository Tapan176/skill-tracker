---
title: "Vector databases and indexes"
summary: "How vector search scales: flat, IVF and HNSW indexes, approximate nearest neighbour trade-offs, and the main options (pgvector, Pinecone, Qdrant, Chroma), plus metadata filtering and hybrid search."
parent: rag
order: 20
level: intermediate
tags: [ai-engineering, rag, vector-database, search]
updated: 2026-12-09
sources:
  - https://github.com/pgvector/pgvector
  - https://qdrant.tech/documentation/
  - https://docs.pinecone.io/
  - https://docs.trychroma.com/
  - https://arxiv.org/abs/1603.09320
---

## TL;DR

A **vector database** stores embedding vectors next to their text and metadata and answers one question fast: "which stored vectors are closest to this query vector?" Comparing against every vector (**flat search**) is exact but slow at scale, so databases build **approximate nearest neighbour (ANN)** indexes such as **IVF** and **HNSW** that check only a small part of the data and accept a small loss in recall. You choose between pgvector (inside Postgres), managed services (Pinecone), dedicated engines (Qdrant) and lightweight tools (Chroma), then add **metadata filtering** and **hybrid search** to make results usable.

## Explained simply

### The problem, before any jargon

A retrieval system (the "R" in RAG, where a model answers questions using your documents) has to find the few passages that best match a question. Keyword search misses passages that say the same thing in different words, so modern systems turn each passage into an **embedding**: a list of numbers (a **vector**, typically 384 to 3,072 numbers long) produced by a model so that passages with similar meaning get similar vectors. The question is turned into a vector the same way. "Find relevant passages" then becomes "find the stored vectors closest to the question's vector".

Comparing the question against every stored vector works fine for ten thousand passages. For a hundred million it is far too slow for a user waiting on an answer, because each comparison involves hundreds of numbers. A **vector database** is a store built to answer "which vectors are closest to this one?" quickly, at scale, while also keeping the original text and labels next to each vector.

### The picture to keep in your head

Picture a giant warehouse where every box sits at a spot given by its coordinates. Each box is one chunk of text; its spot is its embedding. Boxes about similar topics sit near each other.

- Finding the 10 boxes nearest to a given spot is a **k-nearest-neighbour (k-NN)** search, with k = 10.
- "Near" is measured with a **distance**. A common one is **cosine distance**: 0 means pointing in exactly the same direction (same meaning), 1 means unrelated.
- Walking every aisle with a tape measure is **flat search** (brute force). It is always right but slow in a big warehouse.
- Shortcuts that check only part of the warehouse are **approximate nearest neighbour (ANN)** indexes. They are much faster but can occasionally miss a box. The share of the true top 10 that a shortcut actually finds is its **recall**: 0.98 recall@10 means it finds 9.8 of the true 10 on average.
- One shortcut splits the warehouse into zones, each with a signpost at its centre (a **centroid**). You check the signposts, walk only to the few nearest zones and measure there. That is **IVF** (inverted file index). How many zones you visit is the knob `nprobe`.
- Another shortcut is a road network: motorways between distant districts on top, local streets at the bottom. You take the motorway toward the target, then switch to smaller roads. That is **HNSW** (hierarchical navigable small world), a layered graph. The knob `ef_search` sets how many candidates you keep in view near the end.
- Each box also has a shipping label (department, year, tenant). Only considering boxes with certain labels is **metadata filtering**.

### Step by step: four documents, one question

Take four stored chunks with tiny 3-number embeddings (real ones are far longer) and the query vector `[1, 0, 0]`, which stands for "hotel policy".

| id | text | year | vector | cosine distance to query |
| --- | --- | --- | --- | --- |
| 1 | hotel policy: 150 EUR per night | 2026 | [1, 0, 0] | 0.000 |
| 2 | travel expenses and reimbursement | 2024 | [0.9, 0.1, 0] | 0.006 |
| 3 | parental leave: 16 weeks | 2026 | [0, 1, 0] | 1.000 |
| 4 | hotel booking, mixed topic | 2026 | [0.7, 0.7, 0] | 0.293 |

1. **Compute each distance.** Cosine distance is 1 minus (dot product divided by the product of lengths). For row 4: the dot product is 0.7, the length of `[0.7, 0.7, 0]` is about 0.990, so similarity is about 0.707 and distance about 0.293.
2. **Sort ascending.** Flat search returns 1, 2, 4, 3. Rows 1 and 2 are about hotels and travel, row 3 is unrelated.
3. **Add a filter `year = 2026`.** Row 2 is dropped, so the top 3 are 1, 4, 3.
4. **Notice the trap.** If an engine had first fetched the top 2 (rows 1 and 2) and only then applied the filter (**post-filtering**), you would get just one result. With a selective filter, post-filtering can return nothing at all. Good engines apply the filter during the search.

Now the scale effect, from the topic's experiment with 20,000 clustered vectors split into 100 IVF zones:

| nprobe (zones visited) | vectors compared per query | recall@10 |
| --- | --- | --- |
| 1 | 241 | 0.68 |
| 5 | 1,090 | 1.00 |
| 20 | 4,179 | 1.00 |

Visiting 5 zones compares about 5% of the vectors and still finds every true neighbour in that test. That is the whole bargain of ANN: a fraction of the work for almost the same answer.

### The knobs that matter

- **IVF** must be built after you load representative data, because the zone centres come from clustering that data. More `nprobe` means better recall and slower queries.
- **HNSW** builds its graph as you insert. `m` (links per node) and `ef_construction` (effort while building) trade memory and build time for graph quality; `ef_search` trades query speed for recall.
- **Quantisation** stores each number in fewer bits (8, 4 or even 1), cutting memory several times over at a small recall cost.
- Below roughly 100,000 vectors, flat search is often fast enough and exact, so start there.

### Hybrid search in one paragraph

Embeddings capture meaning but can miss exact tokens such as product codes, names or error IDs. Keyword ranking (BM25 or Postgres full-text search) catches those. **Hybrid search** runs both and merges the two ranked lists, usually with **reciprocal rank fusion (RRF)**: each document scores 1 / (60 + rank) in each list, and the scores are added. A document ranked first in both lists scores 1/61 + 1/61, about 0.033, beating one that appears in only one list.

### How you will use this

- Already on Postgres with up to a few million vectors: add the pgvector extension and keep everything in one database.
- Want no servers to run: a managed service such as Pinecone. Heavy filtering or tens of millions of vectors: a dedicated engine such as Qdrant. Prototyping: Chroma or a NumPy array.
- Store chunk ID, source document, embedding model name and dimension with every vector, so you can cite, delete and re-embed.
- Put tenant and permission checks inside the query as hard filters.
- Measure recall by comparing your index against flat search on a sample of real queries before tuning anything else.

## Core idea

### The problem: nearest neighbours at scale

After [[embeddings]], retrieval means finding the **k nearest neighbours (k-NN)** of the query vector among N stored vectors. Exact search costs N distance computations per query, each over hundreds or thousands of dimensions. For 10,000 vectors that is instant. For 100 million it is far too slow and memory-hungry for an interactive app. There is no known way to do exact nearest-neighbour search in high dimensions much faster than scanning, so practical systems give up exactness.

**Approximate nearest neighbour (ANN)** search returns neighbours that are very likely, but not guaranteed, to be the true top k. The quality measure is **recall**: the fraction of the true top k that the index actually returned. An index with 0.98 recall@10 returns on average 9.8 of the true 10. Every ANN index lets you tune a knob that trades recall against speed.

### The three index families

| Index | Idea | Speed | Recall | Memory | Build time |
| --- | --- | --- | --- | --- | --- |
| **Flat** (brute force) | Compare against every vector | Slow at scale | Perfect (1.0) | Raw vectors only | None |
| **IVF** (inverted file) | Cluster vectors, search only the nearest clusters | Fast | Good, tunable | Small overhead | Needs training on data first |
| **HNSW** (hierarchical navigable small world) | Layered proximity graph, greedy walk toward the query | Very fast | Very good | Highest overhead (graph links) | Slowest, supports incremental inserts |

**Flat search** is the right answer more often than people expect: up to roughly 100K vectors it is often fast enough, needs no tuning, and is exact. Start there.

**IVF** (used as `ivfflat` in pgvector, and with variants such as IVF-PQ in FAISS) first runs k-means to split the vectors into `nlist` clusters, each with a centroid. A query is compared to the centroids, and only the `nprobe` closest clusters are scanned. More probes means higher recall and lower speed. IVF indexes must be built after you have representative data, because the centroids come from it.

**HNSW** builds a multi-layer graph in which each vector links to nearby vectors. Upper layers are sparse "highways" with long jumps; the bottom layer contains every vector with short links. Search starts at the top, greedily hops to whichever neighbour is closer to the query, drops a layer, and repeats until the bottom, where a small candidate list (`ef_search`) is explored. Its main parameters:

- `m`: links per node. Higher means better recall and more memory.
- `ef_construction`: candidate list size while building. Higher means a better graph and slower build.
- `ef_search`: candidate list size at query time. Higher means better recall and slower queries.

```mermaid
flowchart TD
  Q["Query vector"] --> L2["Layer 2: few nodes, long jumps"]
  L2 --> L1["Layer 1: more nodes"]
  L1 --> L0["Layer 0: all nodes, short links"]
  L0 --> R["Top k candidates, re-sorted by exact distance"]
```

Quantisation is the other big lever. **Scalar** or **product quantisation** (and binary quantisation) compress each vector to 8, 4 or 1 bit per dimension, cutting memory several times over at a small recall cost; many engines then re-score the top candidates with the full vectors. Related tricks are lower-precision types (pgvector's `halfvec`) and Matryoshka-truncated dimensions.

### Metadata filtering

Real queries are rarely "nearest neighbours of anything". They are "nearest neighbours **where** tenant = 42 **and** year >= 2025 **and** language = 'en'". This is **metadata filtering** (or payload filtering), and it is harder than it sounds for ANN indexes:

- **Post-filtering**: run ANN for the top k, then drop non-matching results. Fast, but you may be left with fewer than k, or none, if the filter is selective.
- **Pre-filtering**: restrict the search to matching vectors first. Correct, but a graph index can fall apart when many nodes are excluded.
- **Filtered/in-index search**: the engine evaluates the filter during graph traversal (Qdrant and Pinecone are built around this), or iterates until enough matches are found (pgvector 0.8 added **iterative index scans** via `hnsw.iterative_scan` for this reason).

Practical rules: index the metadata columns you filter on, keep tenant or permission fields as hard filters (security, not just relevance), and test recall with your real filters.

### Hybrid search

Dense vectors match meaning; **sparse** keyword methods like BM25 match exact tokens (IDs, names, error codes). **Hybrid search** runs both and fuses the ranked lists, most commonly with **reciprocal rank fusion (RRF)**: score = sum over lists of 1 / (k + rank), with k around 60. Engines support this in different ways: Postgres with `tsvector` full-text search plus pgvector, Qdrant with sparse vectors and a fusion query, Pinecone with sparse-dense indexes, or an external search engine (Elasticsearch, OpenSearch) beside the vector store. Tuning and reranking are covered in [[advanced-rag]].

### The main options

| Option | Type | Good for | Notes |
| --- | --- | --- | --- |
| **pgvector** | Postgres extension | Apps already on Postgres; up to millions of vectors; joins and transactions with your relational data | `vector`, `halfvec`, `sparsevec` types; HNSW and IVFFlat indexes; hosted on Supabase, Neon, RDS, Cloud SQL and others |
| **Pinecone** | Fully managed service | Teams who want no operations; serverless scaling; namespaces for multi-tenancy | Closed source; metadata filtering; sparse-dense support |
| **Qdrant** | Open source (Rust), self-host or cloud | Heavy filtering, hybrid queries, quantisation, high performance | Payload filters, named vectors, sparse vectors, multi-vector |
| **Chroma** | Open source, embedded or server | Prototypes, notebooks, small apps | Simplest API; runs in-process; less suited to very large production loads |
| Others | Weaviate, Milvus, OpenSearch k-NN, FAISS (library), LanceDB | Specific needs | FAISS is a library, not a database |

How to choose, in order: (1) Already on Postgres and under a few million vectors? Use pgvector; one system, one backup, SQL joins. (2) Need to avoid operating anything? A managed service. (3) Tens of millions of vectors, strict latency, complex filters? A dedicated engine such as Qdrant. (4) Learning or prototyping? Chroma or a NumPy array.

Whatever you choose, store a **chunk ID, the source document, the model name and the embedding dimension** with each vector so you can re-embed, cite and delete cleanly.

```mermaid
flowchart LR
  Q["Question"] --> E["Embed query"]
  E --> V["Vector index: top 50"]
  Q --> K["Keyword index: top 50"]
  V --> F["Apply metadata filter"]
  K --> F
  F --> RRF["Fuse with RRF"]
  RRF --> RR["Rerank: top 5"]
```

## Example

### Example 1: Flat versus IVF, measured

This runs on any laptop and shows the recall-versus-work trade-off with real numbers.

```bash
pip install numpy scikit-learn
```

```python
# ivf.py - run with: python3 ivf.py
import numpy as np
from sklearn.cluster import KMeans

rng = np.random.default_rng(0)
N, D, K = 20000, 64, 100
centers = rng.normal(size=(50, D))
X = centers[rng.integers(0, 50, N)] + 0.6 * rng.normal(size=(N, D))   # clustered fake embeddings
X /= np.linalg.norm(X, axis=1, keepdims=True)                          # unit vectors: dot = cosine
queries = X[rng.choice(N, 50, replace=False)] + 0.05 * rng.normal(size=(50, D))
queries /= np.linalg.norm(queries, axis=1, keepdims=True)

def flat_search(q, k=10):
    return np.argsort(-(X @ q))[:k]            # exact: compare against every vector

km = KMeans(n_clusters=K, n_init=1, random_state=0).fit(X)    # "training" the IVF index
lists = [np.where(km.labels_ == i)[0] for i in range(K)]       # one inverted list per cluster

def ivf_search(q, k=10, nprobe=5):
    near = np.argsort(-(km.cluster_centers_ @ q))[:nprobe]     # nearest centroids only
    cand = np.concatenate([lists[i] for i in near])            # scan just those clusters
    return cand[np.argsort(-(X[cand] @ q))[:k]]

for nprobe in (1, 5, 20):
    hits, scanned = 0, 0
    for q in queries:
        hits += len(set(flat_search(q)) & set(ivf_search(q, nprobe=nprobe)))
        near = np.argsort(-(km.cluster_centers_ @ q))[:nprobe]
        scanned += sum(len(lists[i]) for i in near)
    print(f"nprobe={nprobe:2d}  recall@10={hits/(10*len(queries)):.2f}  "
          f"vectors scanned/query={scanned//len(queries)} of {N}")
```

Expected output (exact numbers vary a little with library versions):

```text
nprobe= 1  recall@10=0.68  vectors scanned/query=241 of 20000
nprobe= 5  recall@10=1.00  vectors scanned/query=1090 of 20000
nprobe=20  recall@10=1.00  vectors scanned/query=4179 of 20000
```

Scanning about 5% of the data (`nprobe=5`) already finds every true neighbour here. That is the whole idea of ANN: do a fraction of the work for almost the same answer.

### Example 2: pgvector with a filter, an HNSW index and hybrid RRF

Run against any Postgres 14+ with the extension available (for example `docker run -e POSTGRES_PASSWORD=pw -p 5432:5432 pgvector/pgvector:pg17`, then `psql -h localhost -U postgres`).

```sql
CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE docs (
  id        bigserial PRIMARY KEY,
  body      text,
  dept      text,
  year      int,
  embedding vector(3)        -- real models use 384 to 3072 dimensions; 3 keeps the demo readable
);

INSERT INTO docs (body, dept, year, embedding) VALUES
  ('hotel policy: 150 EUR per night', 'finance', 2026, '[1,0,0]'),
  ('travel expenses and reimbursement', 'finance', 2024, '[0.9,0.1,0]'),
  ('parental leave: 16 weeks',        'hr',      2026, '[0,1,0]'),
  ('hotel booking, mixed topic',      'hr',      2026, '[0.7,0.7,0]');

-- HNSW index using cosine distance; m and ef_construction shown at their defaults
CREATE INDEX docs_embedding_hnsw ON docs
  USING hnsw (embedding vector_cosine_ops) WITH (m = 16, ef_construction = 64);

-- plain B-tree index so the metadata filter is cheap
CREATE INDEX docs_year ON docs (year);

SET hnsw.ef_search = 40;                  -- query-time recall/speed knob (default 40)
SET hnsw.iterative_scan = relaxed_order;  -- pgvector 0.8+: keep scanning until the filter is satisfied

-- <=> is cosine distance (0 = identical); filter AND nearest-neighbour in one query
SELECT id, body, embedding <=> '[1,0,0]' AS dist
FROM docs
WHERE year = 2026
ORDER BY embedding <=> '[1,0,0]'
LIMIT 3;
```

Expected output (computed by hand and rounded; tiny tables may use a sequential scan instead of the index, with the same results):

```text
 id |               body               |        dist
----+----------------------------------+---------------------
  1 | hotel policy: 150 EUR per night  |                   0
  4 | hotel booking, mixed topic       |  0.29289
  3 | parental leave: 16 weeks         |                   1
```

Hybrid search with reciprocal rank fusion in plain SQL, combining full-text rank and vector rank:

```sql
WITH vec AS (   -- rank every row by vector distance
  SELECT id, row_number() OVER (ORDER BY embedding <=> '[1,0,0]') AS r FROM docs
), fts AS (     -- rank only rows whose text matches the keyword
  SELECT id, row_number() OVER (ORDER BY ts_rank(to_tsvector('english', body),
                                                 plainto_tsquery('english', 'hotel')) DESC, id) AS r
  FROM docs
  WHERE to_tsvector('english', body) @@ plainto_tsquery('english', 'hotel')
)
SELECT d.id, d.body,
       coalesce(1.0/(60 + vec.r), 0) + coalesce(1.0/(60 + fts.r), 0) AS rrf   -- 1/(k+rank), k = 60
FROM docs d
LEFT JOIN vec USING (id)
LEFT JOIN fts USING (id)
ORDER BY rrf DESC;
```

Expected output (computed by hand and rounded; ties in the keyword rank are broken by id):

```text
 id |                body                |         rrf
----+------------------------------------+---------------------
  1 | hotel policy: 150 EUR per night    | 0.03279
  4 | hotel booking, mixed topic         | 0.03200
  2 | travel expenses and reimbursement  | 0.01613
  3 | parental leave: 16 weeks           | 0.01563
```

Rows 1 and 4 contain the keyword and also rank well on vectors, so they rise to the top.

### Example 3: Chroma with metadata filters

```bash
pip install chromadb      # tested with chromadb 1.5.x
```

```python
# chroma_demo.py
import chromadb

client = chromadb.Client()                        # in-memory; use PersistentClient(path=...) to keep data
col = client.create_collection(
    name="docs",
    configuration={"hnsw": {"space": "cosine"}},  # distance metric used by the HNSW index
)

col.add(
    ids=["a", "b", "c", "d"],
    embeddings=[[1.0, 0.0, 0.0], [0.9, 0.1, 0.0], [0.0, 1.0, 0.0], [0.7, 0.7, 0.0]],  # you can pass your own vectors
    documents=["hotel policy", "travel expenses", "parental leave", "mixed topic"],
    metadatas=[{"dept": "finance", "year": 2026}, {"dept": "finance", "year": 2024},
               {"dept": "hr", "year": 2026}, {"dept": "hr", "year": 2026}],
)

q = [1.0, 0.0, 0.0]
res = col.query(query_embeddings=[q], n_results=3)
print("unfiltered:", res["ids"][0], [round(d, 3) for d in res["distances"][0]])

res = col.query(query_embeddings=[q], n_results=3, where={"year": 2026})   # metadata filter
print("year=2026:", res["ids"][0], [round(d, 3) for d in res["distances"][0]])

res = col.query(query_embeddings=[q], n_results=3,
                where={"$and": [{"dept": "finance"}, {"year": {"$gte": 2025}}]})   # combined filter
print("finance and >=2025:", res["ids"][0])
```

Expected output:

```text
unfiltered: ['a', 'b', 'd'] [0.0, 0.006, 0.293]
year=2026: ['a', 'd', 'c'] [0.0, 0.293, 1.0]
finance and >=2025: ['a']
```

Document `b` is close in meaning but from 2024, so the filter removes it. Pinecone and Qdrant offer the same idea with their own filter syntax (`filter={"year": {"$eq": 2026}}` in Pinecone, `Filter(must=[FieldCondition(...)])` in Qdrant).

## Pitfalls

- **Adding an ANN index too early.** Under about 100K vectors, flat search is exact and fast enough. Add an index when measured latency requires it.
- **Building IVF on an empty table.** Centroids come from the data present at build time. Load representative data first, then create the index, and rebuild after big changes.
- **Index and query metric mismatch.** An index built with `vector_cosine_ops` only helps queries that use `<=>`. Using `<->` silently falls back to a full scan.
- **Never measuring recall.** ANN settings change results. Compare against flat search on a sample, and raise `ef_search` or `nprobe` until recall is acceptable.
- **Post-filtering selective filters.** A filter that keeps 1% of rows can leave you with zero results. Use in-index filtering, iterative scans, or partition by tenant.
- **Skipping access control in retrieval.** Apply user and tenant filters inside the query, not after generation; otherwise private text can leak into answers.
- **Forgetting to re-embed.** Changing the embedding model or dimension invalidates every stored vector. Keep the model name with each row and plan migrations.

> **Note:** Most vector databases are two products in one: a vector index and a metadata store. For many projects the cheapest, safest start is Postgres with pgvector; move to a dedicated engine only when measured scale, latency or filtering needs demand it.

## Revision questions

<details>
<summary>Why not always use exact nearest-neighbour search?</summary>

Exact search compares the query with every vector, so cost grows linearly with the collection and each comparison covers hundreds or thousands of dimensions. At millions of vectors this is too slow and memory-intensive for interactive use, so ANN indexes trade a little recall for large speedups.

</details>

<details>
<summary>Explain how IVF and HNSW each reduce the work of a search.</summary>

IVF clusters the vectors and scans only the `nprobe` nearest clusters. HNSW keeps a layered proximity graph and walks greedily from sparse upper layers down to the dense bottom layer, examining only a small candidate list.

</details>

<details>
<summary>What is recall in ANN search and how would you measure it?</summary>

Recall is the fraction of the true top-k neighbours that the approximate index returns. Measure it by running a sample of queries through a flat (exact) search and through the index, then averaging the overlap.

</details>

<details>
<summary>Why is metadata filtering tricky with ANN indexes, and what are the strategies?</summary>

Post-filtering can return too few results, and pre-filtering can break graph connectivity. Strategies are in-index filtered traversal (Qdrant, Pinecone), iterative scans (pgvector 0.8+), partitioning by tenant, and indexing the filter columns.

</details>

<details>
<summary>When would you choose pgvector over a dedicated vector database?</summary>

When you already run Postgres, have up to a few million vectors, and benefit from SQL joins, transactions and a single system to operate. Move to a dedicated engine when scale, latency or complex filtered and hybrid queries outgrow it.

</details>

<details>
<summary>How does reciprocal rank fusion combine keyword and vector results?</summary>

Each list gives each document a score of 1 / (k + rank), with k typically 60; scores are summed per document across lists, and documents are sorted by the total. It needs no score normalisation, since only ranks are used.

</details>

## Related

- [[embeddings]] for how the vectors are produced and compared
- [[rag]] for how retrieval fits into a full question-answering pipeline
- [[advanced-rag]] for chunking, hybrid tuning, reranking and recall@k evaluation
- [[llm-security]] for access control and embedding-store risks
- [[evals]] for building the test sets that tell you whether retrieval works
