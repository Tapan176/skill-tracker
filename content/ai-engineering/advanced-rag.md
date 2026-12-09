---
title: "Advanced RAG: chunking, hybrid search, reranking and evaluation"
summary: "Techniques that make retrieval reliable: chunking strategies, contextual retrieval, hybrid BM25 plus vector search, reranking, query rewriting, measuring recall@k, and deciding when a long context window beats RAG."
parent: rag
order: 30
level: advanced
tags: [ai-engineering, rag, retrieval, reranking, evaluation]
updated: 2026-12-09
sources:
  - https://www.anthropic.com/news/contextual-retrieval
  - https://platform.claude.com/docs/en/build-with-claude/embeddings
  - https://platform.claude.com/docs/en/build-with-claude/prompt-caching
  - https://platform.claude.com/cookbook/capabilities-retrieval-augmented-generation-guide
  - https://www.sbert.net/examples/applications/cross-encoder/README.html
---

## TL;DR

A basic RAG pipeline (split, embed, take the top 5) works on demos and fails on real data. Reliable retrieval comes from a chain of improvements: **chunk** along natural boundaries, add **context** to each chunk before indexing (**contextual retrieval**), search with **keyword and vector** methods together, **rerank** a wide candidate list down to a few, **rewrite** unclear queries, and **measure** everything with **recall@k** on a test set. If your whole corpus fits in the context window, skip all of it and use long context with caching.

## Explained simply

### The problem, before any jargon

**RAG** (retrieval-augmented generation) means: before a language model answers a question, a search step finds a few relevant passages from your own documents and pastes them into the prompt. The model then answers from those passages instead of from memory.

The simplest version cuts every document into equal pieces, turns each piece into a list of numbers that captures its meaning, and fetches the 5 pieces whose numbers are closest to the question's. It looks great in a demo. On real company documents it quietly fails: the piece that holds the answer says "the limit is 150" without saying limit of what, or the user typed an error code that a meaning-based search treats as noise, or the right piece came 9th when only the top 5 were sent. The model then answers confidently from the wrong text.

Advanced RAG is the set of fixes for these failures, plus the habit of measuring whether each fix helps.

### The picture to keep in your head

Think of a librarian who helps you answer one question by handing you a few index cards.

- **Chunking** is how the books were cut into cards. A **chunk** is one card: the unit the search can return. Cut mid-sentence and the card is useless. Cut at chapter headings and each card makes sense on its own.
- **Contextual retrieval** is writing a note in the corner of every card: "from the 2026 travel policy, hotels section, Europe". A small model writes this 50 to 100 token note for each chunk before anything is indexed.
- **Hybrid search** means the library has two catalogues. One is by meaning (**vector search**, which finds "forgot my password" when the card says "reset a forgotten password"). The other is by exact words (**BM25**, a classic keyword-scoring formula that finds "ERR-4021" exactly). You search both and merge the results.
- **Reranking** is spreading the 50 to 100 merged cards on the desk and actually reading each one next to the question, then keeping the best 3 to 10. A **reranker** is the model that does this careful reading. It is accurate but slow, so it only sees a short list.
- **Query rewriting** is the librarian asking "you mean the 2026 policy, for Germany?" before searching, because "what about for Germany?" does not look like any card.
- **Recall@k** is the scorecard: on a list of test questions with known right cards, how often was a right card among the top k returned?

Where the analogy breaks: a real librarian understands everything. Each search component here is narrow, which is exactly why you stack several of them.

### Step by step: merging two catalogues for one question

Question: "I get error ERR-4021 when I log in, what do I do?" Five chunks in the index:

- A: "ERR-4021 means the account is locked; call the helpdesk."
- B: "If you cannot log in, use the self-service page to reset a forgotten password."
- C: "Troubleshooting login problems: check caps lock, then..."
- D: "Error codes ERR-4000 to ERR-4020 are listed below."
- E: "How to set up two-factor authentication."

1. **BM25** scores exact word matches. "ERR-4021" appears only in A, "error" also appears in D, and "log in" appears in B. Its ranking: A, D, B. C and E share no exact words with the question, so BM25 does not return them.
2. **Vector search** matches meaning. "Problems when I log in" is closest to C, then A, B, E. Its ranking: C, A, B, E.
3. Merge with **reciprocal rank fusion (RRF)**. Each list gives a chunk 1 / (60 + rank) points, and points add up. The 60 is a constant that stops the top rank from dominating.

| Chunk | BM25 rank | Vector rank | RRF score |
| --- | --- | --- | --- |
| A | 1 (0.0164) | 2 (0.0161) | 0.0325 |
| B | 3 (0.0159) | 3 (0.0159) | 0.0317 |
| C | none | 1 (0.0164) | 0.0164 |
| D | 2 (0.0161) | none | 0.0161 |
| E | none | 4 (0.0156) | 0.0156 |

4. A wins because both catalogues liked it. C, the vector search's favourite, drops to third because the keyword side never found it. Notice that RRF only uses positions, never raw scores, so you never have to make BM25 scores and vector similarities comparable.
5. A reranker now reads the question with each of the top candidates and confirms A ("account is locked, call the helpdesk") is the direct answer.
6. A goes into the prompt, and the model answers correctly.

With vector search alone, C would have been first and A second. Fine here, but with 10,000 chunks the exact error code could easily slip below the top 5.

### Why context on each chunk matters

A chunk like "The limit is 150 EUR per night" is unfindable for "hotel budget in Europe": the words "hotel" and "Europe" sit in a heading three paragraphs away. Prepending "This chunk is from ACME's 2026 travel policy, hotels section, Europe" fixes both catalogues at once, because the note is added before embedding and before BM25 indexing. Anthropic reported that top-20 retrieval failures fell from 5.7 percent to 2.9 percent with contextual embeddings plus contextual BM25, and to 1.9 percent with reranking added. Writing a note means re-reading the whole document for each chunk, so **prompt caching** (reusing an already-processed document prefix at a lower price) keeps the indexing bill small.

### Measuring before fixing

Every fix above can also make things worse, so you build a **retrieval test set**: 50 to 200 real questions, each labelled with the chunk that contains the answer. Then:

- **Recall@50 or @100** checks the first stage: did the right chunk at least make the wide net?
- **Recall@5 or precision@5** (the share of the top 5 that are relevant) checks the reranked short list.
- Separately check generation: if you hand the model the perfect chunk, is its answer right?

If recall is low, the problem is retrieval and no prompt change will help. If recall is high and answers are still wrong, look at the prompt and the model.

### When to skip all of this

If the whole knowledge base fits in the model's context window (current Claude models accept up to 1M tokens), you can paste everything in once, cache it, and skip chunking and indexes. You keep RAG when the corpus is far larger, or when different users may only see different documents.

### When you will meet this

- Answers cite the wrong section or say "I could not find this" when the document clearly has it: check recall@k first.
- Users search with SKUs, error codes or function names: add BM25 next to vector search.
- Chunks read like fragments ("as above, the limit is..."): split on headings and add contextual notes.
- The right chunk is retrieved but ranked 8th: add a reranker over 50 to 150 candidates.
- Chat follow-ups like "and for Germany?" retrieve nothing useful: rewrite them into standalone questions.
- The corpus is a few hundred thousand tokens: compare long context with caching against RAG on the same test questions.

## Core idea

### Where basic RAG breaks

The pipeline in [[rag]] can fail in five places: the information was split or lost its context; the right chunk exists but was not ranked in the top k; it was buried among near-misses; the question was phrased very differently from the documents; or the model misread the chunks. Most bugs are in the first four, so fix and measure retrieval before touching prompts.

```mermaid
flowchart LR
  Q["User question"] --> RW["Query rewriting"]
  RW --> BM["BM25 keyword search"]
  RW --> VS["Vector search"]
  BM --> F["Fuse with RRF: top 100"]
  VS --> F
  F --> RK["Reranker: top 5"]
  RK --> G["Claude answers with citations"]
```

### 1. Chunking strategies

**Chunking** decides what one retrievable unit is. Too small and a chunk lacks the context to be understood ("the limit is 150" about what?); too large and its embedding blurs several topics, and you waste prompt tokens.

| Strategy | How it works | Best for | Weakness |
| --- | --- | --- | --- |
| **Fixed size + overlap** | N tokens per chunk, with 10 to 20 percent overlap | Baseline, uniform text | Cuts mid-sentence and mid-table |
| **Structural** | Split on headings, list items, code blocks, table rows; keep the heading path | Docs, wikis, Markdown, HTML | Needs a parser per format |
| **Semantic** | Split where embedding similarity between adjacent sentences drops | Long, unstructured text | Extra cost, variable sizes |
| **Parent-child** | Search small child chunks, return the larger parent section | Precise match plus full context | More storage and plumbing |

A common start: 200 to 500 tokens per chunk, 10 to 20 percent overlap, split on structure first, and store **metadata** (title, section path, URL, date, access group) with every chunk. Prepending the title and heading path to the chunk text is a cheap, effective fix. Tune chunk size with recall@k, not opinion.

### 2. Contextual retrieval

Anthropic's **contextual retrieval** (2024) targets chunks that lose meaning once cut from their document. For every chunk, a small, cheap model reads the whole document plus the chunk and writes a 50 to 100 token blurb that situates it: "This chunk is from ACME's 2026 travel policy, in the section on hotel limits for Europe." That blurb is prepended to the chunk **before** both embedding and BM25 indexing.

Anthropic's reported top-20 retrieval failure rates (lower is better): baseline 5.7 percent; contextual embeddings 3.7 percent; plus contextual BM25 2.9 percent (49 percent fewer failures); plus reranking 1.9 percent (67 percent fewer). Your numbers will differ.

The cost problem (the whole document is re-read for every chunk) is solved with **prompt caching**: mark the document as a cacheable prefix, then each chunk call reads it from cache at a fraction of the normal input price, so the one-time indexing bill stays small. Voyage's `voyage-context-4` model takes a related approach inside the embedding model: pass a document's chunks together and get vectors that know their neighbours.

### 3. Hybrid search

As covered in [[vector-databases]], dense vectors capture meaning and **BM25** captures exact words. The standard recipe:

1. Run BM25 and vector search separately, each returning the top 50 to 150.
2. Fuse the two ranked lists, usually with **reciprocal rank fusion (RRF)**: score(doc) = sum of 1 / (k + rank), k about 60. RRF needs no score normalisation. An alternative is a weighted sum of normalised scores, which needs tuning.
3. Pass the fused top 50 to 100 to a reranker.

Hybrid helps most when queries mix natural language with identifiers (SKUs, error codes, function names).

### 4. Reranking

First-stage search compares query and chunk through two separate embeddings, which is fast but coarse. A **reranker** reads the query and one candidate **together** and outputs a relevance score, which is far more accurate but too slow to run on millions of chunks. So you use a two-stage funnel: cheap retrieval for recall (wide net), expensive reranking for precision (narrow it to 3 to 10).

Options: a **cross-encoder** model (open-source via `sentence-transformers`, or hosted such as Voyage `rerank-2.5`, Cohere Rerank), or an LLM judge (ask a fast model such as `claude-haiku-5-5` to score each candidate). Reranking adds latency (tens to a few hundred milliseconds for cross-encoders, more for LLMs), so rerank only 20 to 150 candidates.

### 5. Query rewriting

Users type short, vague or conversational questions ("what about for Germany?") that do not resemble document text. **Query transformation** fixes this before retrieval:

- **Condense follow-ups**: rewrite a chat turn plus history into a standalone question.
- **Multi-query**: have a model produce 3 to 5 paraphrases or sub-questions, retrieve for each, and fuse the lists.
- **Decomposition**: split "compare the 2025 and 2026 leave policies" into two retrievals.
- **HyDE** (hypothetical document embeddings): let the model write a plausible answer, then embed that answer instead of the question, since answers look more like documents than questions do.
- **Metadata extraction**: turn "2026 finance policies" into a query plus filters `year=2026, dept=finance`.

Each rewrite costs a model call and can drift, so keep the original query in the mix.

### 6. Evaluating retrieval

You cannot improve what you do not measure. Build a **retrieval test set**: 50 to 200 real questions, each labelled with the chunk(s) or document(s) that contain the answer. (Claude can draft questions from chunks; humans must review them.) Then compute:

| Metric | Meaning |
| --- | --- |
| **recall@k** | Fraction of questions where at least one gold chunk is in the top k (or fraction of all gold chunks found). The most important metric for first-stage retrieval. |
| **precision@k** | Fraction of the top k that are relevant. Matters for prompt noise. |
| **MRR** (mean reciprocal rank) | Average of 1 / rank of the first relevant result; rewards putting the answer first. |

Use recall@50 or @100 to judge the first stage and recall@5 or precision@5 to judge the reranked list. Then evaluate **generation** separately: with perfect chunks, is the answer correct and faithful? That separation tells you which half to fix. See [[evals]] for model-graded checks, and re-run the retrieval test on every change to chunking, embedding model or index settings.

### 7. When to use long context instead of RAG

A large context window is an alternative to retrieval. Anthropic's guidance has been that if the knowledge base is small enough (originally about 200K tokens, roughly 500 pages; current Claude models accept up to 1M tokens), you can put all of it in the prompt and cache it, with no chunking, embeddings or index.

| Factor | Long context (with caching) | RAG |
| --- | --- | --- |
| Corpus size | Up to a few hundred thousand tokens | Millions to billions of tokens |
| Cross-document reasoning | Strong, the model sees everything | Weak, only retrieved pieces |
| Cost and latency per query | Large input every time (cheaper with cache hits) | Small input, plus retrieval cost |
| Per-user access control | Hard | Natural, filter at retrieval |
| Accuracy risk | Context rot on very long inputs (see [[tokens-context-windows]]) | Missed retrieval |

Hybrids work too: use RAG to pick the best 50 to 100 documents and give them to the model **whole**, or let an agent search iteratively (see [[agents]]). Decide with an eval: run the same questions both ways and compare accuracy and cost.

## Example

### Example 1: Fixed-size versus structural chunking

```python
# chunk.py - run with: python3 chunk.py
import re

doc = """# Travel policy

## Hotels
Hotel stays are reimbursed up to 150 EUR per night in Europe. In North America the limit is 200 USD. Book through the portal.

## Flights
Economy class is required for flights under 6 hours. Business class needs VP approval.
"""

def fixed_chunks(text, size=120, overlap=30):
    chunks, start = [], 0
    while start < len(text):
        chunks.append(text[start:start + size])   # slice of `size` characters
        start += size - overlap                    # step back by `overlap` so edges are shared
    return chunks

def heading_chunks(text):
    parts = re.split(r"(?m)^## ", text)            # split at every level-2 heading
    title = parts[0].strip().lstrip("# ").strip()
    return [f"{title} > {p.strip()}" for p in parts[1:]]   # keep the heading path in each chunk

print("FIXED")
for i, c in enumerate(fixed_chunks(doc)[:2]):
    print(i, repr(c))
print("\nSTRUCTURAL")
for i, c in enumerate(heading_chunks(doc)):
    print(i, repr(c[:90] + ("..." if len(c) > 90 else "")))
```

Expected output:

```text
FIXED
0 '# Travel policy\n\n## Hotels\nHotel stays are reimbursed up to 150 EUR per night in Europe. In North America the limit is 2'
1 'n North America the limit is 200 USD. Book through the portal.\n\n## Flights\nEconomy class is required for flights under 6'

STRUCTURAL
0 'Travel policy > Hotels\nHotel stays are reimbursed up to 150 EUR per night in Europe. In No...'
1 'Travel policy > Flights\nEconomy class is required for flights under 6 hours. Business clas...'
```

Fixed chunks cut "2" off "200", mix hotels and flights in one chunk, and begin mid-word. Structural chunks each hold one topic and carry their heading path.

### Example 2: BM25 plus dense, fused with RRF, scored with recall@k

This is a complete mini evaluation harness. The "dense" side uses character n-gram TF-IDF as a stand-in so it runs offline; swap in real embeddings in production.

```bash
pip install scikit-learn
```

```python
# hybrid_eval.py
import math, re
from collections import Counter
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

docs = {
    "hotel":   "Hotel stays are reimbursed up to 150 EUR per night in Europe.",
    "flight":  "Economy class is required for flights under 6 hours.",
    "reset":   "Use the self-service page to reset a forgotten password.",
    "err":     "Error ERR-4021 means the account is locked; call the helpdesk.",
    "leave":   "Employees receive 16 weeks of paid parental leave.",
    "expense": "Submit expense reports within 30 days with receipts attached.",
}
ids = list(docs)
texts = [docs[i] for i in ids]
tok = lambda s: re.findall(r"[a-z0-9-]+", s.lower())

def bm25_rank(query, k1=1.5, b=0.75):
    toks = [tok(t) for t in texts]
    avg = sum(map(len, toks)) / len(toks)
    df = Counter(w for t in toks for w in set(t))        # in how many docs each word appears
    scores = []
    for t in toks:
        tf, s = Counter(t), 0.0
        for w in tok(query):
            if w in tf:                                   # exact word match only
                idf = math.log(1 + (len(toks) - df[w] + 0.5) / (df[w] + 0.5))
                s += idf * tf[w] * (k1 + 1) / (tf[w] + k1 * (1 - b + b * len(t) / avg))
        scores.append(s)
    return sorted(range(len(ids)), key=lambda i: -scores[i])   # ties keep list order

# stand-in for dense vectors: character n-grams tolerate word endings and typos
vec = TfidfVectorizer(analyzer="char_wb", ngram_range=(3, 5)).fit(texts)
M = vec.transform(texts)
def dense_rank(query):
    s = cosine_similarity(vec.transform([query]), M)[0]
    return sorted(range(len(ids)), key=lambda i: -s[i])

def rrf(rankings, k=60):
    sc = Counter()
    for r in rankings:
        for pos, i in enumerate(r):
            sc[i] += 1 / (k + pos + 1)                    # reciprocal rank fusion
    return [i for i, _ in sc.most_common()]

def hybrid(q):
    return rrf([bm25_rank(q), dense_rank(q)])

tests = [("ERR-4021", "err"), ("forgot my passwords", "reset"), ("hotels reimbursed per night", "hotel"),
         ("how long for expense receipts", "expense"), ("parental leaves", "leave"),
         ("16 weeks", "leave"), ("account locked", "err")]   # (query, id of the gold document)

def recall_at(rank_fn, k):
    hits = 0
    for query, gold in tests:
        top = [ids[i] for i in rank_fn(query)[:k]]        # ids of the k best results
        hits += gold in top                               # did the right document appear?
    return hits / len(tests)

for name, fn in [("bm25", bm25_rank), ("dense", dense_rank), ("hybrid", hybrid)]:
    print(f"{name:7} recall@1={recall_at(fn,1):.2f} recall@3={recall_at(fn,3):.2f}")
```

Expected output:

```text
bm25    recall@1=0.86 recall@3=1.00
dense   recall@1=1.00 recall@3=1.00
hybrid  recall@1=1.00 recall@3=1.00
```

BM25 misses "forgot my passwords" because no exact word matches ("password" is not "passwords"); all scores are zero, so it returns the first document. The fuzzy side rescues it, and RRF keeps the correct result. Replace `dense_rank` with real embeddings (see [[embeddings]]) and the same harness measures them.

### Example 3: Contextual retrieval and an LLM reranker with Claude

```bash
pip install anthropic
export ANTHROPIC_API_KEY=sk-ant-...
```

```python
# contextual.py
import json
import anthropic

client = anthropic.Anthropic()
DOC = open("travel_policy.txt").read()          # the full source document
chunks = ["The limit is 150 EUR per night.", "Business class needs VP approval."]

def situate(chunk: str) -> str:
    """Write a 1-2 sentence blurb locating the chunk inside the document."""
    r = client.messages.create(
        model="claude-haiku-5-5",                # small, cheap model is enough
        max_tokens=150,
        system=[{
            "type": "text",
            "text": f"<document>\n{DOC}\n</document>",
            "cache_control": {"type": "ephemeral"},   # cache the document across all chunk calls
        }],
        messages=[{"role": "user", "content":
            f"<chunk>\n{chunk}\n</chunk>\nGive a short, succinct context that situates this chunk "
            "within the document to improve search retrieval. Answer with only the context."}],
    )
    return r.content[0].text.strip()

indexed = [f"{situate(c)}\n{c}" for c in chunks]    # embed AND BM25-index this text, not the bare chunk
print(indexed[0])

def rerank(question: str, candidates: list[str], keep: int = 3) -> list[str]:
    numbered = "\n".join(f"[{i}] {c}" for i, c in enumerate(candidates))
    r = client.messages.create(
        model="claude-haiku-5-5",
        max_tokens=300,
        system="Score each passage 0-10 for how well it answers the question. "
               "Reply with only a JSON list of scores, one per passage, in order.",
        messages=[{"role": "user", "content": f"Question: {question}\n\nPassages:\n{numbered}"}],
    )
    scores = json.loads(r.content[0].text)
    order = sorted(range(len(candidates)), key=lambda i: -scores[i])
    return [candidates[i] for i in order[:keep]]

print(rerank("How much can I spend on a hotel?", indexed, keep=1))
```

Expected output (wording varies from run to run):

```text
This chunk is from ACME's 2026 travel policy, in the hotels section covering European accommodation limits.
The limit is 150 EUR per night.
['This chunk is from ACME's 2026 travel policy, in the hotels section covering European accommodation limits.\nThe limit is 150 EUR per night.']
```

The bare chunk would be nearly unfindable; with the blurb it matches "hotel", "Europe" and "travel policy". The first `situate` call writes the cache and later calls read it, which keeps contextualising a large corpus affordable. For 100+ candidates use a dedicated reranker model instead of an LLM.

## Pitfalls

- **Tuning the prompt before the retriever.** If the gold chunk is not in the context, no prompt fixes it. Measure recall@k first and fix retrieval, then generation.
- **No labelled test set.** Without one, every change is a guess. Spend an afternoon building 50 to 100 labelled questions from real user queries.
- **Reranking too few candidates.** A reranker cannot recover a chunk that was never retrieved. Retrieve 50 to 150, rerank to 3 to 10.
- **Chunk size copied from a tutorial.** Try 2 or 3 sizes and compare recall@k.
- **Contextual blurbs that hallucinate.** Instruct "answer with only the context", keep blurbs short, and spot-check samples.
- **Rewriting queries without a fallback.** A bad rewrite loses intent. Search with both original and rewritten queries, and fuse.
- **Choosing long context or RAG by habit.** Run both on your test questions and compare accuracy, latency and cost. The answer changes as models and prices change.

> **Note:** Retrieval quality is a pipeline property. Most gains come from, in rough order of effort: adding structure and context to chunks, adding keyword search, reranking, then rewriting queries. Measure each step so you keep only what helps.

## Revision questions

<details>
<summary>What is contextual retrieval and why does it improve results?</summary>

A small model writes a short description of where each chunk sits in its document, and that text is prepended to the chunk before embedding and BM25 indexing. Chunks that were ambiguous in isolation ("the limit is 150") become findable. Prompt caching keeps the cost of reading the whole document per chunk low.

</details>

<details>
<summary>Why combine BM25 and vector search, and how does reciprocal rank fusion merge them?</summary>

BM25 catches exact terms and identifiers; vectors catch paraphrases. RRF scores each document as the sum of 1 / (k + rank) across lists (k about 60), so documents ranked well by both rise, and no score normalisation is needed.

</details>

<details>
<summary>What does a reranker do that first-stage retrieval cannot, and how is it used in a pipeline?</summary>

A reranker (cross-encoder or LLM) reads the query and a candidate together and scores relevance more accurately than comparing precomputed vectors. It is too slow for the whole corpus, so you retrieve 50 to 150 candidates cheaply and rerank them to the best 3 to 10.

</details>

<details>
<summary>Define recall@k and explain how you would use it to debug a RAG system.</summary>

Recall@k is the share of test questions whose relevant chunk appears in the top k results. If it is low, retrieval is the problem: change chunking, add hybrid search or contextual retrieval, or raise k before reranking. If recall is high but answers are wrong, look at the prompt and the model.

</details>

<details>
<summary>Your corpus is 150K tokens and changes monthly. RAG or long context?</summary>

Long context with prompt caching is probably simpler and gives better cross-document reasoning, since the corpus fits in the window and updates are rare. Confirm by comparing accuracy, latency and cost against a RAG baseline on a question set, and switch to RAG if the corpus grows or needs per-user access control.

</details>

## Related

- [[rag]] for the end-to-end pipeline and grounded generation with citations
- [[embeddings]] for choosing and comparing embedding models
- [[vector-databases]] for indexes, metadata filters and hybrid search in practice
- [[tokens-context-windows]] for context limits and context rot
- [[streaming-and-caching]] for the prompt caching used in contextual retrieval
- [[evals]] for evaluating generated answers
- [[llm-security]] for prompt injection through retrieved documents
