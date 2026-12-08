---
title: "Search engines"
summary: "How full-text search works: inverted indexes, tokenisation and analysers, BM25 relevance scoring, Elasticsearch and OpenSearch basics, Postgres full-text search, Meilisearch and Typesense, and keeping the index in sync."
parent: null
order: 75
level: intermediate
tags: [backend, search, elasticsearch, postgres]
updated: 2026-12-08
sources:
  - https://www.elastic.co/docs/solutions/search/full-text
  - https://opensearch.org/docs/latest/
  - https://www.postgresql.org/docs/current/textsearch.html
  - https://www.meilisearch.com/docs
  - https://typesense.org/docs/
  - https://nlp.stanford.edu/IR-book/html/htmledition/the-inverted-index-1.html
---

## TL;DR

Full-text search finds documents by the words inside them and ranks them by relevance. It works by building an **inverted index** (word to list of documents) after **analysing** text into normalised **tokens**, then scoring matches with a formula such as **BM25**. You can use Postgres full-text search for modest needs, or a dedicated engine (Elasticsearch, OpenSearch, Meilisearch, Typesense) for scale and features, as long as you design how the index stays in sync with your database.

## Core idea

### Why `LIKE '%word%'` is not search

A SQL `WHERE title LIKE '%running shoes%'` scans every row, cannot use a normal B-tree index for a leading wildcard (see [[sql-indexes-queries]]), matches only the exact substring, and returns results in no useful order. Real search must handle word variations ("run", "running", "ran"), typos, multiple words in any order, phrases, filters, and above all **ranking**: the best matches first.

### The inverted index

A **forward index** maps document to words. An **inverted index** flips that: it maps each **term** (a normalised word) to the list of documents containing it, called a **postings list**, often with the positions and counts of the term in each document.

Take three documents:

1. "The quick brown fox"
2. "Quick brown dogs run quickly"
3. "The lazy dog"

After analysis (lowercase, drop stop words, stem) the index looks like:

| Term | Postings (doc: positions) |
| --- | --- |
| quick | 1:[1], 2:[0], 2:[4] (after stemming "quickly" to "quick") |
| brown | 1:[2], 2:[1] |
| fox | 1:[3] |
| dog | 2:[2], 3:[2] |
| run | 2:[3] |
| lazi | 3:[1] (a stemmer's output need not be a real word) |

A query for `quick brown` looks up two postings lists and **intersects** them (documents containing both) or **unions** them (either) and scores the result. Lookups cost roughly the size of the lists, not the size of the collection, which is why search over millions of documents is fast. Storing positions also enables **phrase queries** ("brown fox" next to each other).

```mermaid
flowchart LR
  D["Documents"] --> A["Analyser<br/>tokenise, lowercase, stem"]
  A --> I[("Inverted index<br/>term to postings")]
  Q["Query text"] --> A2["Same analyser"]
  A2 --> L["Look up terms"]
  I --> L
  L --> S["Score with BM25"]
  S --> R["Ranked results"]
```

### Tokenisation and analysers

An **analyser** is the pipeline applied to text at index time and again to the query at search time. Using the same analysis on both sides is what makes "Running" match "run". Its stages:

1. **Character filters**: clean the raw text (strip HTML, map `&` to `and`).
2. **Tokeniser**: split the text into **tokens** (words). The standard tokeniser follows Unicode word boundaries; others split on whitespace, or into **n-grams** (`sho`, `hoe`, `oes`) or **edge n-grams** (`s`, `sh`, `sho`), the basis of search-as-you-type.
3. **Token filters**: **lowercasing**, **stop-word removal** (dropping "the", "a", "of"), **stemming** (cutting words to a root: "running", "runs" become "run"), **lemmatisation** (dictionary-based, more accurate), **synonyms** ("sneakers" equals "trainers"), **ASCII folding** (remove accents: "café" to "cafe").

**Language matters**: stemmers and stop lists are language-specific, and languages such as Chinese, Japanese and Thai have no spaces between words and need special tokenisers. A **keyword** field (not analysed, exact value) is used for ids, emails, enum values, sorting and aggregations; a **text** field is analysed. Many engines let you index the same field both ways.

### Relevance scoring: TF-IDF and BM25

A good score rewards:

- **Term frequency (TF)**: the more times the query term appears in a document, the better, with diminishing returns.
- **Inverse document frequency (IDF)**: rare terms matter more than common ones. A match on "postgres" tells you more than a match on "database" in a database blog.
- **Field length normalisation**: a match in a 5-word title is stronger than in a 5,000-word body.

**BM25** (Best Match 25) is the standard formula, the default in Lucene, Elasticsearch and OpenSearch. In simplified form, for each query term:

```text
score(term, doc) = IDF(term) * ( tf * (k1 + 1) ) / ( tf + k1 * (1 - b + b * (docLength / avgDocLength)) )
```

`k1` (default 1.2) controls how quickly extra occurrences stop helping; `b` (default 0.75) controls how strongly length is penalised. The document score is the sum over the query terms. You rarely tune these; more impactful tools are **field boosting** (title counts 3x the body), **recency or popularity boosts**, and **filters** (which are not scored and are cached). Postgres' `ts_rank` is a simpler, different scoring, and newer engines add **vector (semantic) search** and **hybrid search** that combines BM25 with embedding similarity; see [[ai-engineering/rag]].

### The options

| Option | Type | Strengths | Trade-offs |
| --- | --- | --- | --- |
| **Postgres full-text** (`tsvector`, GIN) | Built into your database | No new system, transactional, always in sync, good filters via SQL | Basic ranking, limited typo tolerance (add `pg_trgm`), faceting is manual, scales with the DB |
| **Elasticsearch** | Distributed search engine on Lucene | Rich queries, aggregations, scale-out, huge ecosystem, vector search | Operationally heavy, JVM memory, eventual consistency, licensing (Elastic License 2.0 and AGPLv3 options since 8.16/2024) |
| **OpenSearch** | Apache-2.0 fork of Elasticsearch 7.10 | Open governance, AWS managed, similar API | Features diverged from Elasticsearch over time |
| **Meilisearch** | Single-binary engine | Instant typo-tolerant search-as-you-type, easy setup, good defaults | Simpler analytics, less tunable, vertical scaling focus |
| **Typesense** | In-memory engine | Very fast, typo tolerance, facets, simple API, clustering | RAM-bound, fewer advanced query types |
| **Managed (Algolia and others)** | SaaS | Zero ops, great UX features | Cost grows with usage, vendor lock-in |

A sensible rule: start with **Postgres full-text** if your data already lives there and search is a modest feature; adopt **Meilisearch or Typesense** for fast user-facing "search as you type" on up to millions of records; choose **Elasticsearch or OpenSearch** for large-scale, complex queries, log analytics or heavy aggregations.

### Elasticsearch and OpenSearch basics

The vocabulary is shared by both:

- A **cluster** of **nodes**. Data lives in **indices** (like tables), each holding JSON **documents**. An index is split into **shards** (each a Lucene index) for parallelism, and each shard has **replicas** for redundancy and read throughput. See [[database-scaling]] for the same ideas.
- A **mapping** declares field types (`text`, `keyword`, `date`, `integer`, `dense_vector`) and analysers. **Dynamic mapping** guesses types from the first document, which is convenient and risky; define mappings explicitly in production.
- Documents are **immutable** segments internally. An update writes a new version, and the old is removed during background **segment merges**. New documents become searchable only after a **refresh** (every 1 second by default), which is why search is **near real-time**, not instant.
- The **Query DSL** is JSON. `match` runs analysed full-text queries, `term` matches exact values, `bool` combines `must` (scored), `filter` (not scored), `should` and `must_not`, and `aggs` computes **facets** such as counts per category.
- You cannot change a field's type or analyser in place; you **reindex** into a new index and switch an **alias** (a stable name pointing at an index) with no downtime.
- Both are designed as a **secondary index**, not a primary store: keep the source of truth in your database.

### Postgres full-text search

PostgreSQL has built-in search with these pieces:

- **`tsvector`**: a sorted list of normalised lexemes with positions, produced by `to_tsvector('english', text)`.
- **`tsquery`**: a query with operators `&` (and), `|` (or), `!` (not), `<->` (followed by). `plainto_tsquery`, `phraseto_tsquery` and `websearch_to_tsquery` parse user input safely; **`websearch_to_tsquery`** understands quotes and `-word`, like a web search box.
- **`@@`**: the match operator.
- **Ranking** with `ts_rank` and `ts_rank_cd`, **weights** `A` to `D` for titles vs bodies via `setweight`, and highlighting with `ts_headline`.
- A **GIN index** on the `tsvector` makes matching fast. Since PostgreSQL 12 you can use a **generated column** to keep the `tsvector` up to date automatically.
- **Typos and prefixes**: add the `pg_trgm` extension (trigram similarity) with a GIN or GiST index for fuzzy matching and `ILIKE '%x%'` acceleration.

Postgres does not implement BM25 natively (extensions such as ParadeDB's `pg_search` add it), and it has no built-in facet counting or distributed scaling. For many apps with fewer than a few million documents it is plenty.

### Keeping the index in sync

A separate search engine means **two copies** of your data, so the index can lag or drift. The main approaches:

```mermaid
flowchart LR
  APP["App"] --> DB[("Database<br/>source of truth")]
  DB -->|"outbox row"| W["Worker or queue"]
  DB -.->|"CDC stream"| W
  W --> IDX[("Search index")]
  APP -->|"queries"| IDX
  CRON["Nightly reindex"] -.-> IDX
```

1. **Dual write**: the app writes the DB and the index in the same request. Simple, but if one fails the two diverge, and there is no transaction across them. Avoid it as the only mechanism.
2. **Transactional outbox**: in the same DB transaction as the change, insert a row into an `outbox` table. A worker reads it and updates the index, retrying until success. This gives **at-least-once** delivery, so indexing must be **idempotent** (use the document id and a version so replays are safe). Queues are covered in [[message-queues]].
3. **Change data capture (CDC)**: tools like Debezium read the database's write-ahead log and stream changes into Kafka and then into the index. No application changes, and it catches writes from any source.
4. **Periodic full reindex**: rebuild into a new index and swap an alias. Good as a safety net and for analyser changes, too heavy as the only mechanism.
5. **Postgres only**: a generated `tsvector` column plus GIN index is **always** consistent with the row, within the same transaction.

Decide how stale search results may be (seconds is typical), handle deletes (an easily forgotten event), include permissions or tenant ids in the index so users cannot see documents they should not, and monitor lag with a metric such as "newest indexed update time vs now". See [[caching]] for the same staleness trade-offs.

## Explained simply

Think of the index at the back of a textbook. Instead of reading the whole book to find "photosynthesis", you open the index, find the word, and see "pages 12, 45, 88". That is an inverted index: from word to places. A search engine builds such an index for every word in every document, after tidying the words so "Photosynthesising" and "photosynthesis" count as the same entry.

When you search for two words, the engine opens both entries and looks at pages listed in both. To decide the order, it asks: how often does the word appear on this page, how rare is the word in the whole book, and is the page short and focused? A page that mentions an unusual word four times in a short paragraph beats a long chapter that mentions a common word once. That is BM25 in plain language.

## Example

### 1. Postgres full-text search with ranking

Requires PostgreSQL 12 or later.

```sql
CREATE TABLE articles (
  id    serial PRIMARY KEY,
  title text NOT NULL,
  body  text NOT NULL,
  -- generated column: always in sync with title/body; title weighted A (highest), body weighted B
  search tsvector GENERATED ALWAYS AS (
    setweight(to_tsvector('english', coalesce(title,'')), 'A') ||
    setweight(to_tsvector('english', coalesce(body,'')),  'B')
  ) STORED
);
CREATE INDEX articles_search_idx ON articles USING GIN (search);   -- makes @@ matches fast

INSERT INTO articles (title, body) VALUES
 ('Running shoes guide', 'How to choose shoes for running on trails and roads.'),
 ('Healthy breakfast',   'Oats, fruit and nuts. A runner often eats this before a long run.'),
 ('Garden tools',        'Spades, rakes and shoes for muddy soil.');

SELECT id, title,
       ts_rank(search, q) AS rank
FROM articles, websearch_to_tsquery('english', 'running shoes') AS q   -- parses user-style input
WHERE search @@ q                                                      -- the match operator
ORDER BY rank DESC;
```

Expected output (rank values will differ slightly):

```text
 id |        title        |   rank
----+---------------------+-----------
  1 | Running shoes guide | 0.9..    (title weight A: both words match)
  3 | Garden tools        | 0.06..   (only "shoes" matches, in the body)
```

Article 2 does not match `running shoes` because `websearch_to_tsquery` ANDs the terms and it contains no "shoe". Note "running" was stemmed to "run", which is why article 2's "run" is a match for "running" alone. Add typo tolerance with trigrams:

```sql
CREATE EXTENSION IF NOT EXISTS pg_trgm;
SELECT title, similarity(title, 'runing shoos') AS sim   -- misspelled on purpose
FROM articles ORDER BY sim DESC LIMIT 1;                  -- returns "Running shoes guide"
```

### 2. Elasticsearch: mapping, indexing and a scored query

Start a single node locally (Elasticsearch 9.x; security off for the demo only):

```bash
docker run --rm -p 9200:9200 -e discovery.type=single-node -e xpack.security.enabled=false \
  docker.elastic.co/elasticsearch/elasticsearch:9.0.0     # use the current 9.x tag
```

```bash
# 1. create an index with an explicit mapping and a custom analyser
curl -s -X PUT localhost:9200/articles -H 'Content-Type: application/json' -d '{
  "mappings": { "properties": {
    "title":    { "type": "text", "analyzer": "english" },
    "body":     { "type": "text", "analyzer": "english" },
    "category": { "type": "keyword" },
    "published":{ "type": "date" } } } }'

# 2. index two documents; ?refresh=true makes them searchable immediately (only for demos)
curl -s -X PUT 'localhost:9200/articles/_doc/1?refresh=true' -H 'Content-Type: application/json' \
  -d '{"title":"Running shoes guide","body":"How to choose shoes for running.","category":"sport","published":"2026-11-01"}'
curl -s -X PUT 'localhost:9200/articles/_doc/2?refresh=true' -H 'Content-Type: application/json' \
  -d '{"title":"Garden tools","body":"Spades, rakes and old shoes.","category":"home","published":"2026-10-01"}'

# 3. search: scored match on text fields (title boosted 3x), unscored filter on category, plus a facet
curl -s localhost:9200/articles/_search -H 'Content-Type: application/json' -d '{
  "query": { "bool": {
    "must":   { "multi_match": { "query": "run shoe", "fields": ["title^3","body"] } },
    "filter": [ { "range": { "published": { "gte": "2026-01-01" } } } ] } },
  "aggs": { "by_category": { "terms": { "field": "category" } } }
}'
```

Expected output (abridged): two hits, document 1 first with a higher `_score` because it matches in the boosted title, and the aggregation:

```text
"hits": [ {"_id":"1","_score":2.1...}, {"_id":"2","_score":0.2...} ],
"aggregations": {"by_category": {"buckets":[{"key":"home","doc_count":1},{"key":"sport","doc_count":1}]}}
```

The English analyser stems "run" and "running" to the same term, so the query `run shoe` matches. To see the analysis, call `POST /articles/_analyze` with `{"analyzer":"english","text":"Running shoes"}`; it returns tokens `run` and `shoe`.

### 3. Meilisearch, plus an outbox worker that keeps an index in sync

Meilisearch needs almost no setup:

```bash
docker run --rm -p 7700:7700 -e MEILI_MASTER_KEY=dev-master-key getmeili/meilisearch:latest   # pin a version in real use

# add documents; the index is created implicitly, "id" is detected as the primary key
curl -s -X POST localhost:7700/indexes/articles/documents -H 'Authorization: Bearer dev-master-key' \
  -H 'Content-Type: application/json' \
  -d '[{"id":1,"title":"Running shoes guide"},{"id":2,"title":"Garden tools"}]'

# typo-tolerant query: "runing" still finds "Running"
curl -s -X POST localhost:7700/indexes/articles/search -H 'Authorization: Bearer dev-master-key' \
  -H 'Content-Type: application/json' -d '{"q":"runing shos"}'
```

Expected: a `hits` array containing article 1, found despite two typos (Meilisearch allows one typo for words of 5 or more characters, two for 9 or more; indexing is asynchronous, so wait for the task to succeed before querying).

Keeping the index in sync with a transactional outbox, in Python with PostgreSQL:

```python
# outbox_worker.py   pip install "psycopg[binary]" meilisearch
import time, psycopg, meilisearch

search = meilisearch.Client("http://localhost:7700", "dev-master-key").index("articles")

SCHEMA = """
CREATE TABLE IF NOT EXISTS outbox (
  id bigserial PRIMARY KEY, article_id int NOT NULL, op text NOT NULL, created_at timestamptz DEFAULT now()
);"""
# In the web request, inside the SAME transaction as the article change:
#   INSERT INTO outbox (article_id, op) VALUES (42, 'upsert');   -- or 'delete'

def run_once(conn):
    with conn.transaction():
        rows = conn.execute(
            "SELECT id, article_id, op FROM outbox ORDER BY id LIMIT 100 FOR UPDATE SKIP LOCKED"  # safe with many workers
        ).fetchall()
        for oid, aid, op in rows:
            if op == "delete":
                search.delete_document(aid)                      # deletes are events too
            else:
                row = conn.execute("SELECT id, title, body FROM articles WHERE id=%s", (aid,)).fetchone()
                if row:
                    search.add_documents([{"id": row[0], "title": row[1], "body": row[2]}])  # idempotent upsert by id
            conn.execute("DELETE FROM outbox WHERE id=%s", (oid,))   # removed only if the whole batch commits
    return len(rows)

with psycopg.connect("dbname=shop") as conn:
    conn.execute(SCHEMA); conn.commit()
    while True:
        if run_once(conn) == 0:
            time.sleep(1)                                        # nothing to do: poll again shortly
```

Expected behaviour: each change appears in search within about a second of the DB commit. If the search engine is down, the worker raises, the transaction rolls back, outbox rows stay, and indexing resumes automatically later, giving at-least-once delivery.

## Pitfalls

- **Using different analysers at index and query time by accident.** The query terms then never match the stored terms. Use the same analyser, except deliberately (for example edge n-grams only at index time for autocomplete).
- **Relying on dynamic mapping in production.** The first document decides a field's type, and a wrong guess (a number-like string, text vs keyword) forces a reindex. Define mappings explicitly and reindex via aliases.
- **Treating the search engine as the primary database.** Engines favour speed and can lose or lag on writes. Keep the source of truth in the database and make the index rebuildable.
- **Dual writes with no recovery.** One failed call leaves the systems inconsistent. Use an outbox or CDC, make indexing idempotent, and schedule an occasional full reindex to heal drift.
- **Forgetting deletes, permissions and tenant filters.** Deleted or private documents showing up in results is a security bug. Index access-control fields and filter on them in every query (see [[api-security]]).
- **Deep pagination.** `from` + `size` beyond 10,000 results is rejected by Elasticsearch by default and is slow; use `search_after` or a point-in-time (PIT) cursor, and let users refine queries instead.
- **Expecting instant visibility.** Refresh intervals and async indexing (Meilisearch tasks, Elasticsearch refresh) mean near real-time. Do not force `refresh=true` on every write in production; design UX that tolerates a second of delay.

> **Note:** Search relevance is a product decision as much as a technical one. Keep a test set of real queries with expected results, change one thing at a time (analyser, boost, synonym), and compare before and after, otherwise improvements for one query silently break others.

## Revision questions

<details>
<summary>What is an inverted index and why does it make search fast?</summary>

It maps each normalised term to the list of documents (and positions) that contain it. A query looks up the few terms it contains and combines their postings lists, so the cost depends on those lists rather than on scanning every document.

</details>

<details>
<summary>What does an analyser do, and why must it be applied to the query as well as to the documents?</summary>

It turns text into tokens through character filters, a tokeniser and token filters such as lowercasing, stop-word removal, stemming and synonyms. Applying the same pipeline to queries makes "Running" and "run" produce identical terms, so they match what is stored in the index.

</details>

<details>
<summary>Explain the intuition behind BM25.</summary>

A document scores higher when query terms appear more often (term frequency, with diminishing returns), when those terms are rare across the collection (inverse document frequency) and when the matching field is short relative to the average (length normalisation). The parameters `k1` and `b` tune saturation and length penalty.

</details>

<details>
<summary>When would you choose Postgres full-text search over Elasticsearch, and what are its limits?</summary>

Choose it when the data is already in Postgres, the corpus is modest and you want simplicity and transactional consistency with a generated `tsvector` column and GIN index. Its limits are basic ranking (no native BM25), weak typo tolerance without `pg_trgm`, manual faceting and no built-in scale-out.

</details>

<details>
<summary>How do you keep a search index in sync with the database, and what can go wrong with dual writes?</summary>

Use a transactional outbox with an idempotent worker, or change data capture, and keep a periodic full reindex as a safety net. With dual writes, one of the two writes can fail or the app can crash between them, leaving the database and index permanently inconsistent without any error being raised.

</details>

<details>
<summary>Why is Elasticsearch search "near real-time", and how do you change a field's analyser in production?</summary>

New documents become visible only after a refresh creates a searchable segment, by default every second. Analysers and field types cannot be changed in place, so you create a new index with the new mapping, reindex the data into it, and switch an alias from the old index to the new one.

</details>

## Related

- [[databases-relational]] for the source-of-truth data you index
- [[sql-indexes-queries]] for B-tree and GIN indexes that power Postgres search
- [[nosql]] for document stores, which share ideas with search indices
- [[message-queues]] for the queues that carry index updates
- [[database-scaling]] for sharding and replicas, which engines apply to indices
- [[caching]] for staleness trade-offs that also apply to indexes
- [[ai-engineering/rag]] for vector and hybrid retrieval
- [[api-security]] for filtering results by permission
