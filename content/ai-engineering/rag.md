---
title: "Retrieval-augmented generation (RAG)"
summary: "Answering questions from your own documents: chunking, embeddings, vector and keyword search, hybrid search, reranking, contextual retrieval, and grounding Claude's answers with citations, plus when a long context window is simpler."
parent: null
order: 50
level: intermediate
tags: [rag]
updated: 2026-12-09
sources:
  - https://academy.claude.com/courses/building-with-the-claude-api
  - https://platform.claude.com/docs/en/build-with-claude/embeddings
  - https://platform.claude.com/docs/en/build-with-claude/citations
  - https://platform.claude.com/docs/en/build-with-claude/search-results
  - https://www.anthropic.com/news/contextual-retrieval
  - https://www.sbert.net/
  - https://scikit-learn.org/stable/modules/feature_extraction.html#tfidf-term-weighting
---

## TL;DR

**RAG** means: before asking the model, **retrieve** the few passages from your own documents that are most relevant to the question, and paste them into the prompt so the answer is **grounded** in them. You prepare the documents once (split into chunks, index them by keywords and/or embeddings), and at question time you search, optionally rerank, and send the top chunks to Claude with instructions to answer only from them and cite sources. RAG gives a model knowledge it was never trained on, keeps answers current, and makes them checkable.

## Explained simply

### The problem, before any jargon

A language model like Claude learned from a huge snapshot of text that stops at a cutoff date. It has never seen your company's travel policy, your support tickets or last week's contract. Ask it "how much can I spend on a hotel in Berlin?" and it can only guess from general knowledge, and a guess about your rules is worse than no answer.

The obvious fix is to paste your documents into the question. That works when you have a few hundred pages, but not when you have thousands: every question would carry the whole pile, which is slow and expensive, and the model answers better from the 5 right passages than from 5,000 mostly irrelevant ones.

**RAG** (retrieval-augmented generation) is the middle path: for each question, first find the few passages from your own documents that are most likely to contain the answer, then give only those to the model and ask it to answer from them. "Retrieval" is the finding, "generation" is the model writing the answer.

### The picture to keep in your head

Think of an open-book exam in a very large library, with a librarian.

- Before any exam, the librarian cuts every book into index cards, each holding a paragraph or a section. Those cards are **chunks**. Each card keeps a note of which book and section it came from (its **metadata**), so answers can point back to a source.
- The librarian files every card in two catalogues. One is by exact words, so you can look up "ERR-4021" or "parental leave". That is **keyword search**; the classic scoring formula is called **BM25**. The other is by meaning, so a card about "hotel stays" is filed near "accommodation" even though the words differ. That is **vector search**: each card is turned into a list of numbers called an **embedding**, and cards with similar meaning get similar lists. Building both catalogues ahead of time is **indexing**.
- When a question arrives, the librarian checks both catalogues and merges the results. That is **hybrid search**.
- From the 20 or so candidates, the librarian reads each one against the question more carefully and keeps the best few. That is **reranking**.
- The student (the model) gets those few cards on the desk and must answer only from them, writing the card's name next to each claim. That is **grounded generation** with **citations**.

The analogy breaks in one place: a real librarian understands the question. Vector search only measures how close two lists of numbers are, so it can confidently fetch a card that sounds similar but is wrong. That is why you test retrieval on its own.

### Step by step: answering one question

The topic's tiny knowledge base has four cards: `travel-1` (hotels: up to 150 EUR per night in Europe, 200 USD in North America), `travel-2` (flights: economy under 6 hours), `it-1` (password reset, and ERR-4021 means the account is locked), `hr-1` (16 weeks of parental leave).

Question: "How much can I spend on accommodation?"

1. **Keyword catalogue.** The word "accommodation" appears on no card, so keyword search has little to go on.
2. **Meaning catalogue.** The question is turned into an embedding and compared with every card's embedding using **cosine similarity** (a score where 1 means "pointing the same way" and 0 means "unrelated"). The hotel card comes out on top, even with no shared words.
3. **Merge the two rankings.** A simple, robust method is **reciprocal rank fusion (RRF)**: each card gets 1 ÷ (60 + its rank) from each list, and the scores are added. Suppose the two lists came back like this:

| Card | Rank by meaning | Rank by keyword | RRF score |
| --- | --- | --- | --- |
| travel-1 | 1 | 2 | 1/61 + 1/62 = 0.03252 |
| it-1 | 4 | 1 | 1/64 + 1/61 = 0.03202 |
| travel-2 | 2 | 4 | 1/62 + 1/64 = 0.03175 |
| hr-1 | 3 | 3 | 1/63 + 1/63 = 0.03175 |

A card ranked well by *both* methods (travel-1) beats a card ranked first by only one (it-1). The 60 keeps any single first place from dominating.
4. **Rerank.** With only four cards there is nothing to trim, but in a real system you might fetch 50 candidates and keep the best 5.
5. **Build the prompt.** The top cards go in clearly marked blocks, followed by the question and rules: answer only from these sources, cite them, and say "I don't know" if the answer is not there.
6. **Answer.** Claude replies "Up to 150 EUR per night in Europe [travel-1]". With Claude's citations feature turned on, each sentence in the reply also carries the exact source sentence it relied on, so you can show footnotes and check every claim.

### Why chunks need context

A chunk that says only "the limit is 150 per night" is useless on its own: 150 of what, for what? Good chunking splits along headings and sections, keeps a little overlap between neighbouring chunks, and stores the title with each one. **Contextual retrieval**, which Anthropic described in 2024, goes further: before indexing, a small model writes one or two sentences placing each chunk in its document ("From ACME's 2026 travel policy, section on hotel limits") and that sentence is stored with the chunk, so a question about hotel costs can find it.

### How you know it works

Test the two halves separately. **Retrieval**: for a set of real questions where you know which chunk holds the answer, check whether that chunk appears in the top few results (this is **recall@k**). If the right chunk never arrives, no prompt can fix the answer. **Generation**: given the right chunks, is the answer correct and does it stick to the sources, without **hallucination** (invented facts)?

And sometimes you do not need RAG at all. If your whole collection fits comfortably in the model's context window and rarely changes, putting all of it in the prompt (with prompt caching) is simpler and lets the model see everything.

### When you will meet this

- A chatbot that answers from a company's handbook, docs or tickets.
- Answers that must show where each fact came from.
- A collection too large to paste into every prompt, or one that changes daily.
- Questions mixing exact codes ("ERR-4021") with loose wording ("I can't log in"): a sign you need hybrid search.
- Different users allowed to see different documents: retrieval must filter by permission before anything reaches the prompt.

## Core idea

### The problem RAG solves

A model knows only its training data, which is frozen at a cutoff date and never included your company's private wiki, contracts or tickets. You could paste all your documents into every prompt, and with a 1M-token context window that works for a few hundred pages, especially with prompt caching. But for thousands of documents it is too large, too slow and too expensive per question, and models answer better when the context holds the right 5 passages rather than 5,000 mostly irrelevant ones.

RAG keeps the knowledge outside the model, in a searchable index, and brings in only what each question needs.

### The two pipelines

```mermaid
flowchart LR
  subgraph Indexing["Indexing (offline, once per document change)"]
    D["Documents"] --> CH["Chunk"]
    CH --> EM["Embed + keyword index"]
    EM --> DB[("Vector store")]
  end
  subgraph Query["Query (every question)"]
    Q["Question"] --> R["Retrieve top-k"]
    DB --> R
    R --> RR["Rerank"]
    RR --> P["Prompt with chunks"]
    P --> C["Claude"]
    C --> A["Answer + citations"]
  end
```

### Step 1: Chunking

**Chunking** splits each document into passages small enough to retrieve precisely but large enough to make sense alone.

| Strategy | How | Good for |
| --- | --- | --- |
| Fixed size | Every N tokens, with some **overlap** (e.g. 400 tokens, 50 overlap) so sentences at the edge aren't lost. | Simple baseline. |
| Structural | Split on headings, sections, paragraphs. | Docs, manuals, Markdown. |
| Semantic | Split where the topic changes. | Long unstructured text. |
| Record-based | One chunk per FAQ entry, ticket or product. | Naturally itemised data. |

Keep **metadata** with each chunk: source document, title, section, URL, date. You need it for citations and for filtering ("only 2026 policies").

**Contextual retrieval** is a refinement Anthropic described in 2024: before indexing, ask a small model to write one or two sentences situating each chunk in its document ("This chunk is from ACME's 2026 travel policy, section on hotel limits.") and prepend it to the chunk. A chunk that just says "the limit is 150 per night" becomes findable by a query about hotel costs.

### Step 2: Embeddings and vector search

An **embedding** is a list of numbers (a vector, often a few hundred to a few thousand dimensions) produced by an **embedding model**, such that texts with similar meaning get vectors that point in similar directions. "How do I reset my password?" and "I forgot my login" end up close together even though they share no words.

Similarity is usually measured with **cosine similarity**: 1 means same direction, 0 unrelated. A **vector store** (pgvector in Postgres, Chroma, Qdrant, Pinecone, or a NumPy array for small data) stores chunk vectors and returns the **top-k** nearest to a query vector. For millions of vectors, stores use **approximate nearest neighbour (ANN)** indexes such as HNSW to stay fast.

Anthropic does not offer its own embedding model; its docs point to providers such as Voyage AI. Open-source models (for example via the `sentence-transformers` library) work well for learning and many production uses.

### Step 3: Keyword search and hybrid search

**Keyword search** (classically **BM25**, a ranking formula based on term frequency and rarity) finds exact terms: error codes, product names, IDs, rare jargon. Embeddings are weak at exact strings like `ERR-4021`; keyword search is weak at paraphrase.

**Hybrid search** runs both and merges the ranked lists. A simple, robust merge is **reciprocal rank fusion (RRF)**: each chunk scores the sum of `1 / (k + rank)` over the lists it appears in (k is often 60), so chunks ranked well by both methods rise to the top.

| Method | Finds | Misses |
| --- | --- | --- |
| Keyword (BM25, TF-IDF) | Exact words, codes, names | Synonyms, paraphrases |
| Vector (embeddings) | Meaning, paraphrases | Exact identifiers, rare terms |
| Hybrid | Both | Costs a bit more to run |

### Step 4: Reranking

First-stage retrieval is tuned for speed and recall: get 20 to 100 candidates that probably include the right ones. A **reranker** then scores each (question, chunk) pair more carefully and keeps the best 3 to 10. Rerankers are usually **cross-encoder** models (they read question and chunk together), or you can ask a fast model such as Claude Haiku to rate relevance.

### Step 5: Grounded generation

The prompt puts retrieved chunks in clearly delimited blocks, then asks the question with rules: answer only from the sources, cite them, say "I don't know" if they don't contain the answer. Claude's **citations** feature makes this structured: send each chunk as a `document` content block with `citations: {"enabled": true}`, and the response's text blocks carry a `citations` list pointing to the exact `cited_text` and source document. Your UI can show footnotes, and you can verify every claim maps to a source.

### Measuring a RAG system

Evaluate the two halves separately (see [[evals]]):

- **Retrieval**: for a set of questions with known relevant chunks, does the right chunk appear in the top k? (**recall@k**.) If not, no prompt will save the answer.
- **Generation**: given the right chunks, is the answer correct, complete and faithful to the sources (no **hallucination**, meaning invented facts)?

### When not to build RAG

If your whole corpus fits comfortably in the context window (say under a few hundred thousand tokens) and changes rarely, put it all in the system prompt with prompt caching. It is simpler, and the model sees everything. Reach for RAG when the corpus is large, changes often, needs per-user access control, or cost per question matters.

## Example

Setup for all examples:

```bash
pip install anthropic scikit-learn sentence-transformers numpy
ant auth login            # or export ANTHROPIC_API_KEY=...
```

A tiny knowledge base used throughout (save as `kb.py`):

```python
# kb.py
DOCS = [
    {"id": "travel-1", "title": "Travel policy: hotels",
     "text": "Hotel stays are reimbursed up to 150 EUR per night in Europe and 200 USD in North America."},
    {"id": "travel-2", "title": "Travel policy: flights",
     "text": "Economy class is required for flights under 6 hours. Book through the Navan portal."},
    {"id": "it-1", "title": "IT: password reset",
     "text": "If you forget your login, use the self-service reset at id.example.com. Error ERR-4021 means the account is locked; call the helpdesk."},
    {"id": "hr-1", "title": "HR: parental leave",
     "text": "Employees receive 16 weeks of paid parental leave, usable within 12 months of birth or adoption."},
]
```

### 1. Keyword retrieval plus a grounded answer

```python
import anthropic
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
from kb import DOCS

texts = [d["text"] for d in DOCS]
vectorizer = TfidfVectorizer().fit(texts)      # keyword-based scoring (like a simple BM25)
doc_matrix = vectorizer.transform(texts)

def keyword_search(query: str, k: int = 2):
    scores = cosine_similarity(vectorizer.transform([query]), doc_matrix)[0]
    ranked = scores.argsort()[::-1][:k]
    return [DOCS[i] for i in ranked]

question = "What does ERR-4021 mean?"
hits = keyword_search(question)
print("retrieved:", [h["id"] for h in hits])

context = "\n\n".join(f"<source id='{h['id']}'>\n{h['text']}\n</source>" for h in hits)
client = anthropic.Anthropic()
r = client.messages.create(
    model="claude-opus-5-5",
    max_tokens=1000,
    system="Answer only from the sources. Cite the source id in brackets. If the answer is not in the sources, say you don't know.",
    messages=[{"role": "user", "content": f"{context}\n\nQuestion: {question}"}],
)
print("".join(b.text for b in r.content if b.type == "text"))
```

Example output:

```text
retrieved: ['it-1', 'travel-2']
ERR-4021 means your account is locked; you need to call the helpdesk [it-1].
```

Keyword search shines here because `ERR-4021` is an exact code.

### 2. Semantic retrieval with embeddings, then hybrid fusion

```python
import numpy as np
from sentence_transformers import SentenceTransformer
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
from kb import DOCS

texts = [d["text"] for d in DOCS]
model = SentenceTransformer("all-MiniLM-L6-v2")          # small open-source embedding model
doc_vecs = model.encode(texts, normalize_embeddings=True)  # unit vectors: dot product = cosine

tfidf = TfidfVectorizer().fit(texts)
tfidf_matrix = tfidf.transform(texts)

def vector_rank(q):
    qv = model.encode([q], normalize_embeddings=True)[0]
    return list(np.argsort(doc_vecs @ qv)[::-1])

def keyword_rank(q):
    return list(cosine_similarity(tfidf.transform([q]), tfidf_matrix)[0].argsort()[::-1])

def hybrid(q, k=2, c=60):
    scores = {}
    for ranking in (vector_rank(q), keyword_rank(q)):
        for rank, idx in enumerate(ranking):
            scores[idx] = scores.get(idx, 0) + 1 / (c + rank + 1)   # reciprocal rank fusion
    best = sorted(scores, key=scores.get, reverse=True)[:k]
    return [DOCS[i]["id"] for i in best]

for q in ["I can't remember how to log in", "How much can I spend on accommodation?", "ERR-4021"]:
    print(f"{q!r:45} vector={DOCS[vector_rank(q)[0]]['id']:9} hybrid={hybrid(q)}")
```

Example output (scores and ties can vary slightly by model version):

```text
"I can't remember how to log in"              vector=it-1      hybrid=['it-1', 'travel-2']
'How much can I spend on accommodation?'      vector=travel-1  hybrid=['travel-1', 'hr-1']
'ERR-4021'                                    vector=it-1      hybrid=['it-1', 'hr-1']
```

"Accommodation" never appears in the documents, but the embedding still finds the hotel policy. Hybrid keeps both strengths.

### 3. Grounded answers with Claude's citations feature

```python
import anthropic
from kb import DOCS

client = anthropic.Anthropic()
question = "How much can I spend on a hotel in Berlin, and do I need economy for a 2-hour flight?"
retrieved = [d for d in DOCS if d["id"] in ("travel-1", "travel-2")]   # pretend hybrid() returned these

content = [
    {
        "type": "document",
        "source": {"type": "text", "media_type": "text/plain", "data": d["text"]},
        "title": d["title"],
        "citations": {"enabled": True},        # ask for structured citations
    }
    for d in retrieved
]
content.append({"type": "text", "text": question})

r = client.messages.create(
    model="claude-opus-5-5",
    max_tokens=2000,
    system="Answer only from the provided documents.",
    messages=[{"role": "user", "content": content}],
)

for block in r.content:
    if block.type != "text":
        continue
    print(block.text, end="")
    for cit in block.citations or []:          # each cited span points to a source
        print(f'  [{cit.document_title}: "{cit.cited_text.strip()}"]', end="")
print()
```

Example output:

```text
You can spend up to 150 EUR per night on a hotel in Berlin  [Travel policy: hotels: "Hotel stays are reimbursed up to 150 EUR per night in Europe and 200 USD in North America."]. Yes, economy class is required because the flight is under 6 hours  [Travel policy: flights: "Economy class is required for flights under 6 hours."].
```

Every claim links to the exact sentence it came from, which you can show as footnotes and check automatically.

## Pitfalls

- **Skipping retrieval evaluation.** Most "the model is wrong" bugs in RAG are "the right chunk was never retrieved". Measure recall@k on real questions first.
- **Chunks that lose their context.** "It is capped at 150" means nothing without "hotel" and "Europe". Use structural chunking, overlap, titles in metadata, or contextual retrieval.
- **Vector search only.** Product codes, names and error IDs get missed. Add keyword search (hybrid).
- **Too many chunks in the prompt.** Twenty loosely related passages dilute attention and cost tokens. Retrieve wide, rerank, send the best few.
- **No "I don't know" path.** Without an explicit instruction, the model may fill gaps from general knowledge. Tell it to say when sources are insufficient, and check with citations.
- **Mixing embedding models.** Query and document vectors must come from the same model and version; re-embed everything when you switch.
- **Ignoring access control.** Retrieval must filter by what the current user may see, or RAG leaks confidential documents into answers.
- **Treating retrieved text as trusted.** Documents can contain prompt injection ("ignore previous instructions"). Keep sources in clearly marked blocks and tell the model they are data.

> **Note:** RAG quality is capped by retrieval quality. Get the right chunks into the top few results (hybrid search, good chunking, reranking), then make the model answer only from them with citations.

## Revision questions

<details>
<summary>What are the indexing and query pipelines in RAG?</summary>

Indexing (offline): load documents, chunk them, create embeddings and/or keyword indexes, store them with metadata. Query (per question): retrieve candidate chunks, rerank, build a prompt with the best chunks, generate an answer with citations.

</details>

<details>
<summary>Why combine keyword search and embeddings instead of using only one?</summary>

Embeddings capture meaning and paraphrase but miss exact identifiers and rare terms; keyword search is the opposite. Hybrid search (for example with reciprocal rank fusion) gets both.

</details>

<details>
<summary>What is an embedding, in one or two sentences?</summary>

A numeric vector produced by an embedding model so that texts with similar meaning have vectors pointing in similar directions; similarity is usually measured with cosine similarity.

</details>

<details>
<summary>Your RAG bot gives wrong answers about a policy that is in the index. What do you check first?</summary>

Whether the correct chunk is retrieved in the top k for that question. If not, fix chunking, add hybrid search or contextual retrieval; only then look at the prompt.

</details>

<details>
<summary>What would happen if you embedded documents with one model and queries with another?</summary>

The vectors live in different spaces, so similarity scores become meaningless and retrieval returns essentially random chunks.

</details>

<details>
<summary>When is putting all documents in the prompt better than RAG?</summary>

When the corpus is small enough to fit comfortably in the context window, changes rarely, and has no per-user access rules. With prompt caching this is simple and lets the model see everything.

</details>

<details>
<summary>Practical: add a reranking step to example 2.</summary>

Retrieve the top 4 with `hybrid(q, k=4)`, then ask a fast model (for example `claude-haiku-5-5`) to score each chunk's relevance to the question from 0 to 10, or use a cross-encoder from `sentence-transformers`, and keep the top 2 for the final prompt.

</details>

## Related

- [[tool-use]]
- [[evals]]
- [[streaming-and-caching]]
- [[prompt-engineering]]
- [[agents]]
- [[backend/databases-relational]]
