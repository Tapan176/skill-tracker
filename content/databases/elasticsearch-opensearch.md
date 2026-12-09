---
title: "Elasticsearch and OpenSearch"
summary: "Distributed search and analytics engines built on Lucene: the inverted index, mappings, analyzers, the query DSL, shards and replicas, near-real-time refresh, and why they should be a secondary store fed from your primary database."
parent: null
order: 80
level: intermediate
tags: [elasticsearch, opensearch, search, lucene]
updated: 2026-12-08
sources:
  - https://www.elastic.co/docs/solutions/search
  - https://www.elastic.co/guide/en/elasticsearch/reference/current/index.html
  - https://opensearch.org/docs/latest/
  - https://lucene.apache.org/core/
  - https://www.elastic.co/guide/en/elasticsearch/reference/current/near-real-time.html
---

## TL;DR

**Elasticsearch** and its fork **OpenSearch** are distributed engines built on **Apache Lucene** that store JSON **documents** in an **inverted index** for fast full-text search, filtering and aggregations. Data is split into **shards** with **replicas** for scale and availability. Treat them as a derived, rebuildable **secondary store** next to a primary database, not as the system of record.

## Core idea

### Where they came from

Elasticsearch (2010, Shay Banon) wraps Lucene with a REST/JSON API, distribution and aggregations. In 2021 Elastic moved from Apache 2.0 to the SSPL/Elastic License; AWS responded with a fork, **OpenSearch** (from Elasticsearch 7.10), now governed by the OpenSearch Software Foundation under the Linux Foundation. Elastic added the AGPLv3 as a license option again in 2024. As of December 2026 both are active: Elasticsearch is on the 9.x line (Lucene 10), OpenSearch on 3.x. The core concepts below apply to both; APIs have diverged in newer features, so check the docs for your product and version. The ELK stack (Elasticsearch, Logstash, Kibana) and OpenSearch Dashboards are the usual UIs for logs. For the general theory of search see [[backend/search-engines]] and [[system-design/search-and-indexing-at-scale]].

### The inverted index

A normal database index maps document to words (a scan). An **inverted index** maps each **term** to the list of documents containing it (a **postings list**), like the index at the back of a book.

```mermaid
flowchart LR
  D1["Doc 1: quick brown fox"] --> A["Analyzer: lowercase and split"]
  D2["Doc 2: brown bear"] --> A
  A --> T["Terms: quick, brown, fox, bear"]
  T --> P["brown -> Doc1, Doc2<br/>fox -> Doc1<br/>bear -> Doc2"]
```

A query for `brown fox` looks up both terms, intersects or unions the postings, and scores matches. Scoring uses **BM25** by default: it rewards terms that are frequent in the document (with saturation), rare across the corpus (**IDF**), and found in shorter fields. Lucene writes immutable files called **segments**; searching merges results from all segments of a shard.

### Mappings and field types

A **mapping** defines the fields of an index and how each is indexed (like a schema). **Dynamic mapping** guesses types from the first document; in production prefer explicit mappings (`dynamic: strict`) because a wrong guess cannot be changed in place; you create a new index and **reindex**.

| Field type | Use | Notes |
| --- | --- | --- |
| `text` | Full-text search | Analyzed (tokenised); not good for sorting or aggregations |
| `keyword` | Exact values: ids, tags, enums | Not analyzed; used for filters, sorting, aggregations |
| `date`, `long`, `double`, `boolean`, `ip` | Structured values | Fast range queries |
| `object` / `nested` | Sub-documents | `object` is flattened, so arrays of objects lose field correlation; `nested` indexes each sub-object separately |
| `dense_vector` (ES) / `knn_vector` (OpenSearch) | Embeddings for vector search | HNSW approximate nearest neighbour, see [[databases/vector-databases-overview]] |
| `geo_point`, `geo_shape` | Location | Distance and bounding-box queries |

Common idiom: a multi-field, such as `title` as `text` for search and `title.raw` as `keyword` for sorting.

### Analyzers

An **analyzer** turns text into terms at index time and (usually) at query time. It has three stages: **character filters** (strip HTML), a **tokenizer** (split into tokens: `standard`, `whitespace`, `keyword`, `ngram`, `edge_ngram`), and **token filters** (lowercase, stop words, stemming, synonyms, ASCII folding). Example: "The Running Foxes" with the English analyzer becomes `run`, `fox` after stop-word removal and stemming. Use `edge_ngram` for autocomplete (`foo` indexed as `f`, `fo`, `foo`). The same analyzer must agree between index and query time or terms will not match.

### The query DSL

Queries are JSON. The key distinction is **query context** (scores relevance: "how well does it match?") versus **filter context** (yes/no, cached, no scoring).

| Query | Purpose |
| --- | --- |
| `match` | Analyzed full-text match on a field |
| `match_phrase` | Terms in order, adjacent |
| `multi_match` | Match across several fields with boosts |
| `term` / `terms` | Exact value on `keyword`, numbers, dates; do not use on `text` |
| `range` | Numeric and date ranges |
| `bool` | Combine clauses: `must` (scored AND), `filter` (non-scored AND), `should` (OR, scored), `must_not` (excluded) |
| `fuzzy` | Typo tolerance via edit distance |
| `knn` | Vector similarity search; can combine with `bool` for hybrid search |
| `nested` | Query inside nested objects |

**Aggregations** compute analytics on matching docs: **bucket** aggregations group (`terms`, `date_histogram`, `range`), **metric** aggregations compute values (`avg`, `sum`, `cardinality`, `percentiles`), and **pipeline** aggregations post-process other aggregations. They are the basis of Kibana dashboards. Aggregations run on `doc_values` (column-oriented structures built at index time for non-text fields), which is why aggregating on an analyzed `text` field is not allowed without enabling the memory-heavy `fielddata`.

Pagination: `from` + `size` is limited by `index.max_result_window` (default 10,000); deep paging needs `search_after` (with a point in time) or the scroll API for exports.

### Cluster, shards and replicas

An **index** is a logical collection of documents split into **primary shards**; each primary can have **replica shards**. A shard is a complete Lucene index. A **cluster** is a group of **nodes** with **roles**: master-eligible (cluster state), data (hot, warm, cold, frozen tiers), ingest (pre-processing pipelines), coordinating-only (route and merge search results), and ML.

```mermaid
flowchart TD
  C["Client"] --> CN["Coordinating node"]
  CN --> S1["Shard 0 primary on node 1"]
  CN --> S2["Shard 1 replica on node 2"]
  CN --> S3["Shard 2 primary on node 3"]
  S1 -.->|"replicates to"| R1["Shard 0 replica on node 2"]
```

- A document is routed to a shard by `hash(_id) % number_of_primary_shards`. This is why **the primary shard count cannot change** after creation (you can split or shrink with special APIs, or reindex).
- Default since Elasticsearch 7.0 is **1 primary and 1 replica** per index. Replicas serve reads and provide failover.
- A **search** is **scatter-gather**: the coordinator sends the query to one copy of every shard, each returns top hits, the coordinator merges. Cost grows with shard count, so avoid thousands of tiny shards. Common guidance is shards in the tens of GB (often cited 10 to 50 GB) and a limited number of shards per GB of heap.
- Cluster health: **green** (all shards allocated), **yellow** (all primaries up, some replicas missing), **red** (some primary missing).

### Near-real-time and durability

A new document is first written to an in-memory buffer and to the **translog** (write-ahead log). A **refresh** (default every 1 second) makes the buffer searchable as a new segment, so search is **near-real-time**, not instant. A **flush** persists segments to disk and clears the translog. Segments are periodically **merged**. Updates are really delete plus reindex of the whole document; frequent updates of big documents are costly. **Index Lifecycle Management** (ILM; OpenSearch has ISM) rolls over indices by age or size through hot, warm, cold and delete phases, and **data streams** wrap this pattern for append-only logs and metrics.

### Use as a secondary store

Search clusters trade strict guarantees for speed: no multi-document ACID transactions, near-real-time visibility, and a history of data-loss edge cases under bad failure conditions, so keep the **source of truth** in a database. Pattern:

```mermaid
flowchart LR
  APP["App"] --> DB[("Primary DB")]
  DB -->|"CDC or outbox"| Q["Queue or Kafka"]
  Q --> IX["Indexer"]
  IX --> ES[("Elasticsearch / OpenSearch")]
  APP -->|"search queries"| ES
```

Use **change data capture** or the **transactional outbox** (see [[backend/ddd-cqrs-event-sourcing]]) to feed the indexer. Make indexing idempotent (use the database id as `_id`, and external versioning) and keep the ability to rebuild the index by reindexing from the database. When you change a mapping, create a new index, reindex, then switch an **alias** atomically.

### Choosing: Elasticsearch, OpenSearch, or alternatives

| Option | Strength | Consider when |
| --- | --- | --- |
| Elasticsearch | Newest features from Elastic (ES&#124;QL, ELSER semantic search, tiered storage) | You use Elastic Cloud or want its feature set |
| OpenSearch | Open governance, AWS managed service, compatible with ES 7.10 APIs | You run on AWS or want a permissive license |
| PostgreSQL full-text | No extra system; see [[databases/postgres-indexes-and-json]] | Modest scale, search tied to relational data |
| Meilisearch, Typesense | Simple typo-tolerant search | App search, small to medium data |
| Solr | Lucene based, mature | Existing deployments |
| ClickHouse | Very fast analytics on logs | Analytics-heavy, less relevance ranking, see [[databases/columnar-analytics]] |

## Explained simply

Suppose you have 10 million product descriptions. Reading each one to find "red running shoes" would take forever. Instead, imagine a back-of-book index: "red" lists every product with red in it, "running" the same, "shoes" the same. Finding products with all three means intersecting three lists, which is quick. The analyzer is the librarian who decides that "Running" and "runs" should both file under "run". Sharding is splitting the book across several shelves so many librarians search at once, and replicas are photocopies so a lost shelf does not lose the book. Because the index is a copy built from your real records, if it breaks you rebuild it.

## Example

### 1. Create an index with an explicit mapping

```bash
curl -s -X PUT "$ES_URL/products" -H 'Content-Type: application/json' -d '{
  "settings": { "number_of_shards": 3, "number_of_replicas": 1 },
  "mappings": {
    "dynamic": "strict",
    "properties": {
      "name":     { "type": "text", "fields": { "raw": { "type": "keyword" } } },
      "brand":    { "type": "keyword" },
      "price":    { "type": "double" },
      "in_stock": { "type": "boolean" },
      "created":  { "type": "date" }
    }
  }
}'
# Expected: {"acknowledged":true,"shards_acknowledged":true,"index":"products"}
```

### 2. A bool query with filters and an aggregation

```bash
curl -s "$ES_URL/products/_search" -H 'Content-Type: application/json' -d '{
  "query": {
    "bool": {
      "must":   [ { "match": { "name": "running shoes" } } ],
      "filter": [ { "term": { "in_stock": true } },
                  { "range": { "price": { "lte": 120 } } } ]
    }
  },
  "aggs": { "by_brand": { "terms": { "field": "brand", "size": 5 } } },
  "size": 10
}'
# Expected: top 10 hits ranked by BM25 on name, plus counts of the top 5 brands among matches.
```

The `filter` clauses do not affect score and can be cached; only `match` contributes to ranking.

### 3. Bulk indexing from Python with idempotent ids

```python
from elasticsearch import Elasticsearch, helpers  # the opensearch-py client is analogous

es = Elasticsearch(os.environ["ES_URL"], api_key=os.environ["ES_API_KEY"])

def actions(rows):
    for r in rows:
        yield {"_index": "products", "_id": r["id"], "_source": r}  # db id as _id => safe to retry

helpers.bulk(es, actions(fetch_changed_rows()))  # batch sizes of a few MB are typical
```

Worked sizing example (illustrative): 600 GB of data, target 30 GB shards, so 20 primary shards; with 1 replica that is 40 shards and 1.2 TB of disk before overhead, so size nodes for roughly 1.5 to 2 TB total.

## Pitfalls

- **Treating it as a primary database.** No transactions and eventual visibility; always keep a rebuild path from the real store.
- **Dynamic mapping in production.** One stray field type (a number first, string later) causes rejected documents or **mapping explosion** from thousands of fields; set `dynamic: strict` or `false` and limit fields.
- **Wrong field type.** `term` queries on `text` fields miss because the stored terms are analyzed; use a `keyword` sub-field.
- **Too many shards.** Oversharding wastes heap and slows searches; undersharding blocks scaling because primary count is fixed.
- **Deep pagination with `from` and `size`.** Memory grows with depth; use `search_after`.
- **Ignoring split brain and quorum.** Run an odd number (at least 3) of dedicated master-eligible nodes.
- **Frequent updates of large documents.** Each update rewrites the document; model counters elsewhere or use partial updates sparingly.
- **Exposing the cluster to the internet unauthenticated.** Enable security (TLS and auth); older setups were openly compromised.
- **Assuming ES and OpenSearch APIs stay identical.** Features such as vector search, ES|QL and security plugins differ between them.

> **Note:** Changing analyzers or field types requires reindexing, so keep each index behind an alias and treat reindexing as a routine operation.

## Revision questions

<details>
<summary>What is an inverted index and why is it fast for text search?</summary>

It maps each term to the list of documents (and positions) containing it. A query looks up a few terms and combines their postings lists instead of scanning every document, so the work depends on the number of matching documents, not the corpus size. Terms are normalised by an analyzer so variants match.

</details>

<details>
<summary>What is the difference between text and keyword fields?</summary>

text is analyzed into tokens for full-text relevance search but cannot be used efficiently for exact match, sorting or aggregations. keyword stores the whole value as one term for exact filtering, sorting and aggregations. Often you map both with a multi-field.

</details>

<details>
<summary>Why can't you change the number of primary shards of an existing index, and how do you cope?</summary>

Documents are routed by hash(id) modulo the primary shard count, so changing it would misplace documents. Use the split or shrink APIs for power-of-two style changes, or create a new index with the right count and reindex, switching an alias when complete.

</details>

<details>
<summary>Explain query context versus filter context in a bool query.</summary>

must and should clauses are scored for relevance; filter and must_not clauses only include or exclude and do not affect scoring, so they are faster and cacheable. Put exact conditions (status, ranges, ids) in filter and fuzzy text matching in must.

</details>

<details>
<summary>How would you keep an Elasticsearch index in sync with PostgreSQL?</summary>

Write to Postgres as the source of truth and publish changes via CDC or a transactional outbox to a queue, with an idempotent indexer using the row id as the document id. Support full reindex into a new index behind an alias for schema changes and drift repair; accept near-real-time lag.

</details>

<details>
<summary>What does "near-real-time" mean in Elasticsearch?</summary>

A written document is searchable only after the next refresh (default every second) creates a new searchable segment. The translog provides durability in between. You can force a refresh in tests but should not on every write in production.

</details>

## Related

- [[backend/search-engines]] for search theory and the wider landscape
- [[system-design/search-and-indexing-at-scale]] for sharding and indexing pipelines
- [[databases/postgres-indexes-and-json]] for the Postgres full-text alternative
- [[databases/vector-databases-overview]] for kNN and hybrid search
- [[databases/choosing-a-database]] for when search is the right engine
- [[databases/time-series-databases]] for log and metric storage comparisons
- [[devops/logging-stack]] for the ELK style logging use case
