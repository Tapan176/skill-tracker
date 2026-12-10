---
title: "Search at scale"
summary: "How search systems stay fast over billions of documents: inverted indexes, segments, document vs term sharding, scatter-gather, typeahead, ranking pipelines, and every major query type (full-text, fuzzy, geo, vector, hybrid)."
parent: null
order: 125
level: advanced
tags: [system-design, search, indexing, ranking]
updated: 2026-12-09
sources:
  - https://www.elastic.co/guide/en/elasticsearch/reference/current/index-modules.html
  - https://lucene.apache.org/core/
  - https://nlp.stanford.edu/IR-book/
  - https://www.elastic.co/guide/en/elasticsearch/reference/current/search-suggesters.html
  - https://dl.acm.org/doi/10.1145/3292500.3330701
---

## TL;DR

A **search engine** answers "which documents contain these words, and which are the best matches?" without scanning every document. It does this with an **inverted index** (word to list of documents), split into immutable **segments**, spread over **shards**, and queried with **scatter-gather**: ask every shard for its top results, then merge. Good results come from a multi-stage **ranking pipeline** (cheap retrieval of thousands, expensive re-ranking of tens). Typeahead, fuzzy, geo and vector search are variations on the same machinery. For engine basics see [[backend/search-engines]]; this page is about scaling and designing it.

## Explained simply

### The problem, before any jargon

You type "red running shoes" into a shop's search box and expect the best ten products back in a fraction of a second. The shop has a billion product descriptions. The obvious approach, reading every description and checking whether it contains those words, takes minutes at that size. A normal database index does not help much either: it is good at "find the row whose ID is 42" or "names starting with Sm", not "any text that contains the word running somewhere".

So search systems need three things a plain database does not give you:

1. A way to jump straight to the documents containing a word, without reading the rest.
2. A way to split that work over many machines, because one machine cannot hold or search it all.
3. A way to put the *best* matches first, not just any matches.

### The picture to keep in your head

Think of the index at the back of a textbook. To find "photosynthesis" you do not read 800 pages; you look the word up at the back and get a list of page numbers.

- That back-of-book index is an **inverted index**: a map from each word to the list of documents that contain it. "Inverted" because a document normally lists its words; here each word lists its documents.
- Each word in it is a **term** (a cleaned-up word, for example lowercased).
- The list of document numbers next to a term is its **posting list**, kept sorted.
- Before words go into the index, a set of cleaning rules called an **analyzer** splits text into words and normalises them: lowercase, drop words like "the", reduce "running" to "run". The same rules must run on the user's query, or the words will not match.

Now make the textbook a library of a million books. You hire 100 librarians, each owning 10,000 books and keeping their own back-of-book index for just those books. Each librarian's portion is a **shard**. A receptionist, the **coordinator**, takes your question, shouts it to all 100, collects each one's ten best matches with a score, and picks the overall best ten. That pattern is called **scatter-gather**. The catch: the receptionist must wait for the slowest librarian before answering.

### Step by step: three documents, one query

Take three tiny documents:

- doc1: "Red running shoes"
- doc2: "Blue running jacket"
- doc3: "Red jacket"

1. **Analyze each document.** Lowercase and split: doc1 becomes `red`, `running`, `shoes`, and so on.
2. **Build the inverted index** by writing each document's number next to each of its terms:

| Term | Posting list |
| --- | --- |
| red | 1, 3 |
| running | 1, 2 |
| shoes | 1 |
| blue | 2 |
| jacket | 2, 3 |

3. **Analyze the query** "Red Running" with the same rules: `red`, `running`.
4. **Look up each term**: `red` gives [1, 3], `running` gives [1, 2].
5. **Intersect** the two lists for an AND query. Because both are sorted, walk them side by side like merging two sorted piles: 1 and 1 match (keep 1), then 3 against 2, advance the smaller, the list ends. Result: [1].
6. **Score** the matches (next section) and return doc1.

Nothing outside those two short lists was read. That is why search is fast. Now spread it out: put doc1 and doc2 on shard A and doc3 on shard B, each with its own small inverted index. The coordinator sends "red running" to both, A answers [doc1], B answers nothing, and the coordinator merges. With a hundred shards it is the same, just more answers to merge.

### Why the best results come first

Finding matches is half the job; ordering them is the other half. Systems use a funnel, because the expensive judgments can only be made on a few documents:

1. **Retrieval**: cheaply pull perhaps 10,000 candidates from the index.
2. **BM25 scoring**: the standard text-relevance formula. It gives more weight to rare words (matching "shoes" says more than matching "the"), gives diminishing credit for repeating a word, and adjusts for document length. Keeps about 1,000.
3. **Re-ranking**: a trained model (called **learning to rank**) looks at richer signals such as freshness, popularity and past clicks, and reorders the top 100 or so.
4. **Business rules**: remove near-duplicates, add ads, apply safety filters, and show 10.

It is like hiring: a quick keyword screen on thousands of CVs, phone screens for a hundred, full interviews for ten.

### Why new documents take about a second to appear

Popular engines (Elasticsearch, OpenSearch and Solr, all built on a library called Lucene) never edit an index file in place. New documents collect in memory, and roughly every second (Elasticsearch's default refresh) they are written out as a new small, read-only index file called a **segment**. Queries search all segments. In the background, small segments are **merged** into bigger ones. So search is **near-real-time**: a new product shows up after the next refresh, not instantly.

### The scaling traps in plain words

- **Waiting for the slowest shard.** With 100 shards, any one being slow makes the whole query slow. Engines keep **replicas** (copies) of each shard so a request can go to the least busy copy.
- **Deep pages.** Asking for page 10,000 at 10 results per page makes every shard send its top 100,010 candidates to the coordinator. Use a cursor ("continue after this last result") instead.
- **Too many tiny shards.** Each shard costs memory and coordination; Elastic's rough guidance is 10 to 50 GB per shard.
- **Two kinds of search.** Word-matching (**lexical**) search is great for exact names and codes. **Vector** search turns text into lists of numbers that capture meaning, so "sneakers" can find "trainers". **Hybrid** search runs both and merges the lists.

### How to spot it

- A document exists in the database but search cannot find it: the analyzer used at index time differs from the one used at query time.
- Results look right but slow at the 99th percentile: one shard or node is lagging in scatter-gather.
- "I saved it but it is not in search yet": refresh delay, the near-real-time behaviour.
- Product search that misses obvious synonyms or typos: lexical only, no fuzzy matching, synonyms or vector retrieval.
- In a system design interview, "design search for X": expect inverted index, document-based shards, scatter-gather, and a ranking funnel.

## Core idea

### Why a database scan does not work

`SELECT * FROM docs WHERE body LIKE '%running shoes%'` reads every row. At 1 billion documents that is minutes. A **B-tree index** (see [[backend/sql-indexes-queries]]) helps with exact values and prefixes, but not with "any document containing the word". Search needs a different structure.

### The inverted index

An **inverted index** maps each **term** (a normalized word) to a **posting list**: the sorted list of document IDs that contain it, often with extra data per entry (term frequency, positions).

```
doc1: "red running shoes"
doc2: "blue running jacket"
doc3: "red jacket"

red     -> [1, 3]
running -> [1, 2]
shoes   -> [1]
blue    -> [2]
jacket  -> [2, 3]
```

Query `red AND running` intersects the lists `[1,3]` and `[1,2]` and gives `[1]`. Because lists are sorted, the intersection is a linear merge, sped up with **skip lists** or **galloping search** so a short list can jump through a long one. Lists are compressed (delta encoding of gaps plus bit-packing, for example Lucene's block-based encoding), so a 100 TB corpus index can fit mostly in memory and page cache.

### Analysis: turning text into terms

Before indexing (and before querying, with the same rules) text passes through an **analyzer**:

1. **Tokenizer**: splits text into tokens ("Running-Shoes!" becomes `running`, `shoes`).
2. **Filters**: lowercase, remove **stop words** (the, a), **stem** (running to run) or **lemmatize**, fold accents, expand **synonyms** (sneakers = trainers).

Mismatched analyzers at index and query time are the number one cause of "my document exists but search cannot find it".

### Segments: immutable index files

Lucene-based engines (Elasticsearch, OpenSearch, Solr) never edit an index in place. New documents go to an in-memory buffer; a **refresh** (default every 1 s in Elasticsearch) writes a new small immutable **segment** that becomes searchable. A **translog** (write-ahead log) makes un-flushed writes durable. Deletes are just a bit in a "deleted" bitmap. Background **merges** combine small segments into big ones and drop deleted docs. This is the same idea as an LSM tree (see [[dbms/lsm-trees]]) and explains why search is **near-real-time**, not instant: a document is searchable after the next refresh, typically about 1 second.

```mermaid
flowchart LR
  W["Write"] --> B["In-memory buffer + translog"]
  B -->|"refresh ~1s"| S1["Segment 1"]
  S1 --> M["Background merge"]
  S2["Segment 2"] --> M
  M --> S3["Bigger segment"]
  Q["Query"] --> S1
  Q --> S2
  Q --> S3
```

### Sharding: document-partitioned vs term-partitioned

One machine cannot hold or query everything, so the index is split. There are two classic ways.

| Scheme | How it splits | Query path | Pros | Cons |
| --- | --- | --- | --- | --- |
| **Document-partitioned** (local index) | Each shard holds a full inverted index for a subset of documents | Send the query to all shards, each returns its local top K, merge | Simple writes (one shard per doc), shards independent, easy rebalancing | Every query touches every shard; tail latency is the slowest shard |
| **Term-partitioned** (global index) | Each shard holds the posting lists for a subset of terms | Query only shards owning the query terms, ship lists to a coordinator | Fewer shards touched per query | A document update touches many shards; long lists must be shipped; hot terms ("the") create hot shards |

Almost every production system (Elasticsearch, Solr, Vespa, Google's early design) uses **document partitioning**, because writes stay simple and hot terms do not concentrate on one node. Routing a document to a shard is usually `hash(doc_id) mod num_shards` (Elasticsearch fixes the shard count at index creation, because changing it changes the mapping; see [[sharding-partitioning]] and [[consistent-hashing]] for alternatives).

### Scatter-gather and the tail latency problem

```mermaid
sequenceDiagram
  participant C as Client
  participant Co as Coordinator
  participant S1 as Shard 1
  participant S2 as Shard 2
  participant S3 as Shard 3
  C->>Co: search "red running shoes"
  Co->>S1: top 10 + scores
  Co->>S2: top 10 + scores
  Co->>S3: top 10 + scores
  S1-->>Co: 10 doc ids + scores
  S2-->>Co: 10 doc ids + scores
  S3-->>Co: 10 doc ids + scores
  Co->>S1: fetch stored fields for winners
  Co-->>C: merged global top 10
```

This is a **query-then-fetch** two-phase protocol: phase one gets only IDs and scores from every shard, the coordinator merges them into a global top K, and phase two fetches the document bodies for just those winners. The response time is the slowest shard, so p99 latency of one shard becomes the median of the whole query with 100 shards. Mitigations: **replicas** (send each shard request to the least-loaded copy, or to two copies and take the first answer, a "hedged request"), timeouts with partial results, and keeping shard count moderate (Elastic's guidance is roughly 10 to 50 GB per shard; too many tiny shards waste memory and coordination).

**Deep pagination** is a trap: asking for page 10,000 (`from=100000, size=10`) forces each shard to return 100,010 candidates. Use `search_after` (cursor on the last sort values) or a scroll/point-in-time snapshot instead.

### Replication and consistency

Each shard has a primary and N replicas. Replicas serve reads (more throughput) and provide failover. Indexing goes to the primary, then replicates; a query may hit a replica that has not yet refreshed, so two users can briefly see different results. Search indexes are almost always a **derived view** of a source-of-truth database, fed by CDC (change data capture) or a queue, so you can rebuild them (see [[replication]], [[consistency-models]]).

### Ranking: a multi-stage pipeline

You cannot run an expensive model on a billion documents, so ranking is a funnel.

```mermaid
flowchart LR
  Q["Query"] --> QU["Query understanding: spell, synonyms, intent"]
  QU --> R["L0 retrieval: inverted index + ANN, ~10k candidates"]
  R --> L1["L1 scoring: BM25 + cheap features, ~1k"]
  L1 --> L2["L2 re-rank: learning to rank, ~100"]
  L2 --> L3["L3 business rules: dedupe, diversity, ads, ~10"]
  L3 --> OUT["Results page"]
```

- **Retrieval (L0)**: find candidates cheaply. Boolean match on the inverted index; optionally union with vector nearest neighbours.
- **BM25** is the standard lexical score: it rewards terms that are rare across the corpus (**IDF**, inverse document frequency), saturates repeated occurrences (term frequency has diminishing returns, parameter k1 around 1.2) and normalizes for document length (parameter b around 0.75). Elasticsearch and Lucene use BM25 by default since version 5/Lucene 6.
- **Learning to rank (LTR)**: a model (gradient-boosted trees such as LambdaMART, or a neural cross-encoder) takes features (BM25 per field, freshness, click-through rate, popularity, personalization, price) and re-scores the top few hundred. Training labels come from clicks and human raters.
- **Final stage**: apply business rules, diversity (do not show 10 near-duplicates), sponsored slots, safety filters.
- **Evaluation**: offline metrics such as **NDCG@10** (rewards putting good results first), **MRR**, precision/recall; online A/B tests on click-through and conversion.

### Typeahead (autocomplete)

Typeahead must return suggestions within roughly 50 to 100 ms per keystroke, so it uses specialized structures. Detailed design lives in [[design-typeahead-leaderboard]]; the building blocks are:

| Approach | How it works | Strength | Weakness |
| --- | --- | --- | --- |
| **Trie with top-K cache** | Each node stores the top suggestions for its prefix | O(prefix length) lookup, simple | Memory heavy, hard to update live |
| **Edge n-grams** | Index `s`, `sh`, `sho`, `shoe` as terms; normal inverted lookup | Reuses the main engine, typo tolerant when combined with fuzzy | Index size grows |
| **FST completion suggester** | A compact **finite state transducer** held in memory (Elasticsearch `completion` field) | Very fast, small | Prefix only, rebuilt per segment, not for general search |
| **Query-log driven** | Suggest popular past queries, ranked by frequency and recency | Suggestions are real, high-quality queries | Cold start, needs privacy filtering |

Typeahead ranking combines prefix match, global popularity (counted in a stream with time decay), personalization and locale. Clients **debounce** (wait 100 to 200 ms after the last keystroke) and cache by prefix.

### Types of search you will be asked about

Each is a different index structure or query on top of the same cluster.

- **Full-text (lexical) search**: tokenize and match terms, score with BM25. Best for keyword-heavy corpora. Index: inverted.
- **Phrase and proximity**: "red running shoes" as an exact sequence, or words within N positions. Needs **positions** stored in the posting list. More expensive.
- **Prefix and wildcard**: `run*`. Prefix uses sorted term dictionary ranges; leading wildcards (`*ing`) are slow because they cannot use the sorted dictionary, so index reversed terms or n-grams.
- **Fuzzy (typo tolerant)**: matches within edit distance 1 or 2 (Levenshtein). Lucene builds a **Levenshtein automaton** and intersects it with the term dictionary rather than scoring every term. Alternatives: n-gram overlap, phonetic codes (Soundex, Metaphone).
- **Faceted search and aggregations**: counts per category/brand/price range alongside results ("Brand: Nike (432)"). Uses **doc values**, a column-oriented on-disk structure, not the inverted index.
- **Geo search**: "within 5 km" or "in this polygon". Implemented with **BKD trees** (Lucene points), geohash or **S2/H3** cell indexes; see [[design-ride-sharing]].
- **Structured filters**: numeric ranges, dates, booleans, applied as cheap bitset filters before scoring and cached.
- **Vector (semantic) search**: documents and queries become **embeddings**, and you find nearest neighbours by cosine or dot product. Exact search is O(N), so engines use **approximate nearest neighbour (ANN)** indexes: **HNSW** (graph, high recall, memory heavy), **IVF** (cluster then search a few clusters), **PQ** (compressed vectors). See [[ai-engineering/embeddings]] and [[databases/vector-databases-overview]].
- **Hybrid search**: run lexical and vector retrieval, then fuse. **Reciprocal Rank Fusion (RRF)** scores each document as the sum of `1/(k + rank)` across lists (k often 60), needing no score normalization. Often followed by a cross-encoder reranker. Hybrid typically beats either alone because lexical wins on exact names and codes, vectors on paraphrase.
- **Multi-modal and image search**: embeddings from a CLIP-style model in the same vector index.

### Comparison of retrieval types

| Type | Index structure | Handles typos? | Understands meaning? | Cost | Use when |
| --- | --- | --- | --- | --- | --- |
| Full-text BM25 | Inverted index | No (needs fuzzy) | No | Low | Catalogs, logs, docs with exact terms |
| Fuzzy | Inverted + automaton | Yes | No | Medium | User-typed names |
| Prefix/typeahead | Trie, FST, n-grams | Optional | No | Low | Search boxes |
| Geo | BKD, S2/H3 | n/a | n/a | Low | Maps, nearby |
| Vector ANN | HNSW, IVF, PQ | Somewhat | Yes | High memory | Semantic, RAG, recommendations |
| Hybrid + rerank | Both + fusion | Yes | Yes | Highest | Best quality for product and doc search |

## Example

### Elasticsearch index with analyzer, edge n-gram typeahead and hybrid-ready mapping

```bash
# Create an index with 3 shards and 1 replica, an edge n-gram analyzer for autocomplete
curl -s -X PUT "$ES_URL/products" -H 'Content-Type: application/json' -d '{
  "settings": {
    "number_of_shards": 3,
    "number_of_replicas": 1,
    "analysis": {
      "filter": { "edge": { "type": "edge_ngram", "min_gram": 1, "max_gram": 15 } },
      "analyzer": {
        "autocomplete_index": { "tokenizer": "standard", "filter": ["lowercase", "edge"] },
        "autocomplete_search": { "tokenizer": "standard", "filter": ["lowercase"] }
      }
    }
  },
  "mappings": { "properties": {
    "title": { "type": "text", "fields": { "ac": { "type": "text",
        "analyzer": "autocomplete_index", "search_analyzer": "autocomplete_search" } } },
    "brand": { "type": "keyword" },
    "price": { "type": "float" },
    "embedding": { "type": "dense_vector", "dims": 384, "index": true, "similarity": "cosine" }
  } }
}'

# Typeahead: user typed "runn"
curl -s "$ES_URL/products/_search" -H 'Content-Type: application/json' -d '{
  "size": 5, "_source": ["title"],
  "query": { "match": { "title.ac": "runn" } }
}'
# Expected: titles like "Running shoes", "Running jacket" (index holds r, ru, run, runn ... for "running")
```

The `search_analyzer` does not apply n-grams to the query, so `runn` is matched as one term against the stored grams.

### Worked numbers: how many shards?

Illustrative estimate for a product catalog.

- 200 million documents at 2 KB each is about 400 GB of source, and the index with fields is roughly 1.0 to 1.5x that: say 500 GB.
- Target 30 GB per shard: 500 / 30 is about 17, so choose 18 primary shards for headroom (growth, rebuilds).
- 1 replica doubles storage to 1 TB and adds read capacity.
- If a single shard handles about 200 queries per second at your latency target, 3 copies of each shard (1 primary + 2 replicas) give about 600 QPS per shard group. Each query touches all 18 shards, so cluster-wide QPS is about 600 (not 18 x 600), because every query consumes capacity on every shard group.

This last point surprises people: with document partitioning, adding shards makes each query cheaper per shard but does not raise QPS; adding **replicas** raises QPS.

### Reciprocal Rank Fusion in Python

```python
def rrf(rankings, k=60):
    """rankings: list of lists of doc ids, best first. Returns fused list."""
    scores = {}
    for ranking in rankings:
        for rank, doc in enumerate(ranking, start=1):
            scores[doc] = scores.get(doc, 0.0) + 1.0 / (k + rank)
    return sorted(scores, key=scores.get, reverse=True)

bm25   = ["d3", "d1", "d7", "d2"]
vector = ["d1", "d9", "d3", "d4"]
print(rrf([bm25, vector]))
# ['d1', 'd3', 'd9', 'd7', 'd4', 'd2'] -- d1 and d3 appear in both lists so they rise
```

## Pitfalls

- **Using the search index as the primary database.** Segments merge, mappings are hard to change and writes are near-real-time. Keep a source of truth and make the index rebuildable.
- **Too many small shards.** Each shard carries fixed memory and file-handle overhead, and every query fans out to all. Size shards in tens of GB, and use time-based indexes with rollover for logs.
- **Deep pagination.** `from + size` over 10,000 is blocked by default in Elasticsearch (`index.max_result_window`). Use `search_after`.
- **Analyzer mismatch** between index and query, or changing an analyzer without reindexing. Mapping changes for existing fields generally require a reindex into a new index and an alias swap.
- **Ignoring tail latency.** Average latency looks fine while p99 explodes under fan-out. Use replicas, hedged requests, caching of filters, and timeouts that return partial results.
- **Mapping explosion.** Dynamic mapping on arbitrary JSON keys creates thousands of fields and bloats cluster state. Disable dynamic mapping or use `flattened` fields.
- **Relying on vectors alone.** Pure semantic search misses exact SKUs, error codes and names. Use hybrid retrieval.
- **Forgetting relevance evaluation.** Without a judged query set and NDCG, "improvements" are opinions.

> **Note:** Refresh interval trades freshness for throughput. During a large bulk load set `refresh_interval` to `-1` (or 30s), load, then restore it; a 1 s refresh creates many tiny segments and slows indexing.

## Revision questions

<details>
<summary>What is an inverted index and why is it faster than scanning for text queries?</summary>

It maps each normalized term to a sorted posting list of document IDs (plus frequencies and positions). A query looks up the term lists and intersects or unions them instead of reading each document, so cost depends on the size of the posting lists, not the corpus size. Lists are compressed and intersections use skipping.

</details>

<details>
<summary>Compare document-partitioned and term-partitioned indexes. Which do real systems use and why?</summary>

Document partitioning gives every shard a full index of a document subset; queries fan out to all shards and results are merged. Term partitioning places each term's posting list on one shard, so queries touch fewer shards, but writes touch many shards and common terms create hot nodes and large transfers. Production systems use document partitioning for simple writes, balanced load and easy rebalancing.

</details>

<details>
<summary>Why does adding shards not increase query throughput in a document-partitioned cluster, and what does?</summary>

Each query is sent to one copy of every shard, so total work per query grows with shard count. More shards reduce per-shard work and help latency and capacity for data volume, but QPS scales by adding replicas, because replicas let different queries run on different copies in parallel.

</details>

<details>
<summary>Describe a multi-stage ranking pipeline and why it is staged.</summary>

Cheap retrieval over the inverted index (and optionally ANN) yields thousands of candidates; BM25 plus simple features trims to hundreds; a learned model (LambdaMART or a cross-encoder) re-ranks the top few; final rules add diversity, dedupe and business logic. Staging exists because expensive models cannot run over the full corpus within a latency budget.

</details>

<details>
<summary>How would you design typeahead that responds in under 100 ms?</summary>

Use a prefix structure: a trie with precomputed top-K per node, edge n-grams in the search index, or an FST completion suggester held in memory. Rank by popularity from query logs with time decay plus personalization, cache by prefix at the CDN or client, debounce keystrokes, and update the popularity data asynchronously from a stream rather than on the request path.

</details>

<details>
<summary>What is hybrid search and how does Reciprocal Rank Fusion work?</summary>

Hybrid search runs lexical (BM25) and vector retrieval and merges the lists. RRF gives each document the sum of 1/(k + rank) over every list it appears in (k often 60), so documents ranked well in several lists rise without needing comparable raw scores. A reranker may follow.

</details>

## Related

- [[backend/search-engines]] for the single-node basics of Elasticsearch and full-text search
- [[databases/elasticsearch-opensearch]] for operating a cluster
- [[sharding-partitioning]] and [[consistent-hashing]] for how to split data
- [[replication]] for replica behaviour and lag
- [[design-typeahead-leaderboard]] for the full typeahead case study
- [[design-web-crawler]] for how documents get into the index
- [[ai-engineering/embeddings]] and [[databases/vector-databases-overview]] for vector retrieval
- [[probabilistic-data-structures]] for Bloom filters and sketches used in search systems
