---
title: "Embeddings and semantic similarity"
summary: "What embeddings are, how cosine similarity measures meaning, how to choose an embedding model (Voyage, OpenAI, open-source), what dimensions and normalisation mean, and uses beyond RAG such as clustering and classification."
parent: rag
order: 10
level: beginner
tags: [ai-engineering, rag, embeddings, search]
updated: 2026-12-09
sources:
  - https://platform.claude.com/docs/en/build-with-claude/embeddings
  - https://www.sbert.net/
  - https://developers.openai.com/api/docs/guides/embeddings
  - https://docs.voyageai.com/docs/embeddings
  - https://huggingface.co/spaces/mteb/leaderboard
---

## TL;DR

An **embedding** is a list of numbers (a **vector**) that an **embedding model** produces from a piece of text so that texts with similar meaning get vectors that point in similar directions. You compare vectors with **cosine similarity** to find "things about the same idea" without sharing any words. Embeddings power semantic search and RAG, and also clustering, classification, deduplication and recommendations.

## Explained simply

### The problem, before any jargon

Computers compare text letter by letter. To a plain keyword search, "How do I reset my password?" and "I forgot my login" are unrelated, because they share no important words. A support site built that way fails the customer who phrases things differently from whoever wrote the help article, which is most customers.

What we want is a way to compare texts by **meaning**: "these two are about the same thing" even when the words differ. Embeddings are that way. They turn each piece of text into a list of numbers so that texts with similar meaning get similar lists. Once meaning is numbers, "find related text" becomes simple arithmetic that a computer can do millions of times a second. That is the engine under semantic search and RAG (retrieval-augmented generation, where you look up relevant documents and hand them to a model like Claude), and also under clustering, classification and deduplication.

### The picture to keep in your head

Imagine a huge map of ideas, and a mapmaker who can read any sentence and stick a pin in the map where it belongs.

- The mapmaker is the **embedding model**: a neural network that reads text and outputs a position. It was trained on vast numbers of sentence pairs, rewarded for putting a question near its answer and a sentence near its paraphrase, and for pushing unrelated pairs apart (this style of training is called **contrastive learning**).
- The pin's position is the **embedding**: a list of numbers, also called a **vector**. On a paper map a position has two numbers (east and north). The idea map has hundreds or thousands of directions, so an embedding has hundreds or thousands of numbers. That count is the **dimension**, commonly 384, 768, 1024, 1536 or 3072.
- Sentences about pasta end up in one neighbourhood, sentences about tax law in another, and "I forgot my login" lands right beside "How do I reset my password?".
- To find related text you pin the question and look at its **nearest neighbours**.

The usual way to measure "near" is **cosine similarity**. Think of each pin as an arrow drawn from the centre of the map. Cosine similarity asks only "how closely do these two arrows point the same way?" and ignores how long they are. It runs from -1 (opposite directions) through 0 (unrelated) to 1 (same direction); for text it usually lands between 0 and 1. Ignoring length is useful because a one-line question and a long paragraph about the same topic should count as close.

One rule matters more than any other: **the same mapmaker must place every pin**. Two different models draw completely different maps, so a query embedded with one model cannot be compared with documents embedded by another.

Where the analogy breaks: on a real map you can read off "this is north". In an embedding no single number has a readable meaning. Only the geometry (which pins are near which) carries information.

### Step by step: cosine similarity by hand

Real embeddings have hundreds of numbers, but the arithmetic is identical with three. Pretend, just for this example, that the three numbers mean "about accounts", "about money" and "about food".

- Query Q, "I can't sign in": `[4, 1, 0]`
- Document A, "Use the reset page if you forget your login": `[3, 0, 1]`
- Document B, "The cafeteria serves lunch from 11:30": `[0, 1, 4]`

Cosine similarity is the **dot product** (multiply matching positions and add) divided by the two lengths (each length is the square root of the sum of squares).

1. Dot product of Q and A: 4×3 + 1×0 + 0×1 = **12**.
2. Length of Q: √(16 + 1 + 0) = √17 ≈ **4.123**.
3. Length of A: √(9 + 0 + 1) = √10 ≈ **3.162**.
4. Cosine(Q, A) = 12 / (4.123 × 3.162) ≈ **0.92**. Very close.
5. Dot product of Q and B: 4×0 + 1×1 + 0×4 = **1**.
6. Length of B: √(0 + 1 + 16) = √17 ≈ **4.123**.
7. Cosine(Q, B) = 1 / (4.123 × 4.123) = 1/17 ≈ **0.06**. Nearly unrelated.

| Document | Dot product | Lengths multiplied | Cosine |
| --- | --- | --- | --- |
| A (login reset) | 12 | 13.04 | 0.92 |
| B (cafeteria) | 1 | 17.00 | 0.06 |

The search returns A first, although Q and A share no words. A vector database does exactly this, just with far more numbers and clever indexes so it does not have to compare against every document.

### Normalising: making the arithmetic cheaper

If you scale every arrow to length 1 (called **normalising**, giving a **unit vector**), the "divide by the lengths" step becomes "divide by 1". Cosine similarity then equals the plain dot product, and straight-line (**Euclidean**) distance gives the same ranking too. Most hosted models already return normalised vectors, so you can use the fastest measure, the dot product. If you ever shorten vectors yourself, normalise them again afterwards.

Some modern models are trained so that the first few hundred numbers already form a usable, smaller embedding (**Matryoshka** training, named after the nesting dolls). That lets you ask for, say, 512 numbers instead of 2048 and save storage at a small cost in accuracy. Storage matters: one 1536-number vector of 32-bit floats is about 6 KB, so ten million chunks need roughly 60 GB before any index.

### Queries and documents are not always treated alike

Many models embed a short question differently from a long stored passage, because the two have different shapes. Voyage models take an `input_type` of `"query"` or `"document"`; some open models expect text prefixes such as `query:` and `passage:`. Skipping this quietly lowers accuracy, so read the model card.

### What a similarity score is not

A score of 0.78 does not mean "78% relevant". It only means "closer than 0.70 with this model on this data". Each model has its own typical range, so any cut-off ("treat as duplicate above 0.9") must be chosen by testing on your own examples. Embeddings also blur fine detail: exact numbers, error codes like `ERR-4021`, and negation ("allowed" versus "not allowed") can look almost identical. That is why real search systems pair embeddings with keyword search.

### When you will meet this

- **Semantic search and RAG**: chunks of your documents are embedded once and stored; each question is embedded and matched against them.
- **Clustering**: embed thousands of reviews or tickets, group nearby vectors, then ask Claude to name each group.
- **Classification with few labels**: embed short label descriptions ("billing questions", "bug reports") and assign each new item to the nearest one.
- **Deduplication**: flag pairs whose similarity is above a threshold you tested.
- **Recommendations and routing**: "items like this one", or "which agent should handle this request?".
- **Choosing a model**: Anthropic does not sell an embedding model and points to Voyage AI; OpenAI and open-source `sentence-transformers` models are common alternatives. Pick by testing a few on 50 to 200 of your own real questions, not by leaderboard alone, and re-embed everything if you switch.

## Core idea

### From text to a point in space

Computers match strings exactly: "reset password" and "I forgot my login" have no words in common, so a keyword search treats them as unrelated. An embedding model fixes this by mapping each text to a point in a high-dimensional space where **distance reflects meaning**. Texts about the same thing land near each other; unrelated texts land far apart.

The model is a neural network trained (usually with **contrastive learning**) on huge numbers of text pairs: it is rewarded for placing a question near its answer, a sentence near its paraphrase, and pushed to separate random pairs. After training, you never look at individual numbers; only the geometry matters.

```mermaid
flowchart LR
  T1["How do I reset my password?"] --> M["Embedding model"]
  T2["I forgot my login"] --> M
  T3["Quarterly revenue report"] --> M
  M --> V1["Vector A"]
  M --> V2["Vector B"]
  M --> V3["Vector C"]
  V1 -. "close" .- V2
  V1 -. "far" .- V3
```

### Dimensions

The number of values in the vector is its **dimension** (or dimensionality). Typical sizes are 384, 768, 1024, 1536 and 3072. More dimensions can encode finer distinctions but cost more to store and search: a 1536-dimension vector of 32-bit floats is about 6 KB, so ten million chunks need about 60 GB before any index overhead.

Many modern models are trained with **Matryoshka representation learning**, so the first N dimensions already form a usable, smaller embedding. That lets you request or truncate to a shorter vector (for example OpenAI's `dimensions` parameter, or `output_dimension` for Voyage models) and trade a little accuracy for large savings. If you truncate manually, **re-normalise** afterwards.

### Measuring similarity

Three common measures:

| Measure | Formula idea | Range | Notes |
| --- | --- | --- | --- |
| **Cosine similarity** | Angle between vectors: dot(a, b) / (norm(a) * norm(b)) | -1 to 1 (text usually 0 to 1) | Ignores vector length; the default for text. |
| **Dot product** | Sum of element-wise products | Unbounded | Same ranking as cosine if vectors are unit length; fastest. |
| **Euclidean (L2) distance** | Straight-line distance | 0 and up | Same ranking as cosine on unit vectors. |

**Normalisation** means scaling a vector to length 1. Most hosted models return normalised vectors already (check the docs). With unit vectors the three measures give the same ranking, so you can use the cheapest, dot product. If your model does not normalise, either normalise yourself or use cosine.

Do not treat similarity scores as absolute probabilities. A score of 0.78 means "closer than 0.70", not "78% relevant". The useful range depends on the model, so pick thresholds by measuring on your own data.

### Choosing an embedding model

Anthropic does not offer an embedding model; its documentation recommends Voyage AI, and Claude works with any provider. Options:

| Family | Examples | Strengths | Trade-offs |
| --- | --- | --- | --- |
| **Voyage AI** (hosted) | `voyage-4`, `voyage-4-large`, `voyage-4-lite`, `voyage-code-4`, plus rerankers | Strong retrieval quality, long inputs (32K tokens), variable output dimensions (256 to 2048), domain models for code, finance and law | Paid API, data leaves your environment |
| **OpenAI** (hosted) | `text-embedding-3-small` (1536 dims by default), `text-embedding-3-large` (3072) | Easy, widely supported, `dimensions` parameter | Paid API |
| **Open source** (self-hosted) | `sentence-transformers` models such as `all-MiniLM-L6-v2` (384 dims), BGE, E5, GTE, Nomic and Qwen embedding models | Free, private, runs on CPU or GPU, can be fine-tuned | You operate it; quality and speed vary |

Model names change quickly, so check each provider's current list. To choose objectively:

1. Look at the **MTEB** leaderboard (Massive Text Embedding Benchmark) for a shortlist, but treat it as a hint, not proof.
2. Build a small test set from your own data: 50 to 200 real questions with the chunk that should answer each.
3. Measure **recall@k** (is the right chunk in the top k?) for each candidate model, dimension and chunk size. See [[advanced-rag]].
4. Factor in cost, latency, max input length, language support, licence and privacy requirements.

### Queries versus documents

Many models are **asymmetric**: a short query ("hotel limit Berlin") and a long document passage are embedded differently. Voyage models take an `input_type` of `"query"` or `"document"`; some open models want text prefixes like `query:` and `passage:`. Always follow the model card. The other hard rule: **query and document vectors must come from the same model and version**. If you switch models, re-embed everything.

### What embeddings cannot do

- They compress text into a fixed-size vector, so fine details such as exact numbers, negation ("allowed" vs "not allowed") and identifiers (`ERR-4021`) are fuzzy. That is why production search combines embeddings with keyword search (see [[vector-databases]]).
- Text longer than the model's input limit is truncated, so you must split documents into chunks first.
- Quality depends on language and domain. A general English model may do poorly on legal Japanese or source code.

### Uses beyond RAG

Anything that needs "how similar are these?" can use embeddings:

- **Semantic search** over support tickets, code, products, images (with multimodal models).
- **Clustering and topic discovery**: embed thousands of reviews, cluster the vectors (k-means, HDBSCAN), then ask Claude to name each cluster.
- **Classification with few labels**: embed the label descriptions and assign each input to the nearest label, or train a small logistic regression on the vectors.
- **Deduplication and near-duplicate detection**: flag pairs above a similarity threshold.
- **Recommendations**: "users who read this also read" via nearest neighbours.
- **Anomaly detection**: items far from all clusters.
- **Routing**: choose which prompt, agent or tool should handle a request by similarity to example requests.
- **Evaluation**: compare model output to a reference answer by semantic similarity (a cheap, coarse signal; see [[evals]]).

## Example

### Example 1: Cosine similarity and normalisation by hand

```bash
pip install numpy
```

```python
# cos.py - run with: python3 cos.py
import numpy as np

a = np.array([1.0, 2.0, 3.0])
b = np.array([2.0, 4.0, 6.0])      # same direction as a, twice as long
c = np.array([3.0, 1.0, -1.0])     # points somewhere else

def cosine(x, y):
    return float(np.dot(x, y) / (np.linalg.norm(x) * np.linalg.norm(y)))

print("cos(a,b) =", round(cosine(a, b), 4))   # 1.0: identical direction, length ignored
print("cos(a,c) =", round(cosine(a, c), 4))   # small: nearly unrelated directions
print("dot(a,b) =", float(np.dot(a, b)), "(raw dot product grows with length)")

an, bn, cn = (v / np.linalg.norm(v) for v in (a, b, c))   # normalise to length 1
print("normalised dot(a,b) =", round(float(np.dot(an, bn)), 4),
      " dot(a,c) =", round(float(np.dot(an, cn)), 4))      # dot now equals cosine
print("euclid(a,b) =", round(float(np.linalg.norm(a - b)), 4))
print("euclid(an,bn) =", round(float(np.linalg.norm(an - bn)), 4))   # 0.0 once normalised

# Matryoshka-style truncation: keep the first 3 dims, then re-normalise
v = np.array([0.6, 0.5, 0.4, 0.3, 0.2, 0.1])
v = v / np.linalg.norm(v)
short = v[:3] / np.linalg.norm(v[:3])
print("truncated:", np.round(short, 3), "norm:", round(float(np.linalg.norm(short)), 3))
```

Expected output:

```text
cos(a,b) = 1.0
cos(a,c) = 0.1612
dot(a,b) = 28.0 (raw dot product grows with length)
normalised dot(a,b) = 1.0  dot(a,c) = 0.1612
euclid(a,b) = 3.7417
euclid(an,bn) = 0.0
truncated: [0.684 0.57  0.456] norm: 1.0
```

Euclidean distance says `a` and `b` are far apart (3.74) even though they point the same way; cosine says they are identical. After normalising, all measures agree.

### Example 2: Semantic search with an open-source model

```bash
pip install sentence-transformers numpy
```

```python
# semantic.py
import numpy as np
from sentence_transformers import SentenceTransformer

docs = [
    "Hotel stays are reimbursed up to 150 EUR per night in Europe.",
    "If you forget your login, use the self-service reset page.",
    "Employees receive 16 weeks of paid parental leave.",
    "The cafeteria serves lunch from 11:30 to 14:00.",
]

model = SentenceTransformer("all-MiniLM-L6-v2")        # small open model, 384 dimensions, downloads once
doc_vecs = model.encode(docs, normalize_embeddings=True)   # unit vectors, so dot product = cosine
print("shape:", doc_vecs.shape)

for query in ["I can't remember how to sign in", "How much can I spend on accommodation?"]:
    q = model.encode([query], normalize_embeddings=True)[0]
    scores = doc_vecs @ q                               # one cosine score per document
    best = int(np.argmax(scores))
    print(f"{query!r} -> {docs[best]!r} (score {scores[best]:.2f})")
```

Expected output (scores vary slightly by library version):

```text
shape: (4, 384)
"I can't remember how to sign in" -> 'If you forget your login, use the self-service reset page.' (score 0.55)
'How much can I spend on accommodation?' -> 'Hotel stays are reimbursed up to 150 EUR per night in Europe.' (score 0.47)
```

Neither query shares keywords with its best match ("sign in" vs "login", "accommodation" vs "hotel"), yet both retrieve the right document.

### Example 3: Hosted embeddings with Voyage and few-label classification

```bash
pip install voyageai numpy
export VOYAGE_API_KEY=pa-...      # create a key at voyageai.com
```

```python
# voyage_classify.py
import numpy as np
import voyageai

vo = voyageai.Client()   # reads VOYAGE_API_KEY from the environment

labels = {
    "billing": "Questions about invoices, payments, refunds and pricing",
    "bug": "Reports of errors, crashes and things that do not work",
    "feature": "Requests for new functionality or improvements",
}
tickets = [
    "I was charged twice this month",
    "The export button throws a 500 error",
    "Could you add dark mode?",
]

def embed(texts, kind):
    # input_type tells the model whether this is a short query or a stored document
    r = vo.embed(texts, model="voyage-4", input_type=kind, output_dimension=512)
    v = np.array(r.embeddings)
    return v / np.linalg.norm(v, axis=1, keepdims=True)   # normalise defensively

label_vecs = embed(list(labels.values()), "document")
ticket_vecs = embed(tickets, "query")
print("vector size:", ticket_vecs.shape[1])

names = list(labels)
for t, v in zip(tickets, ticket_vecs):
    sims = label_vecs @ v                 # similarity to each label description
    print(f"{t!r:42} -> {names[int(np.argmax(sims))]}")
```

Expected output:

```text
vector size: 512
'I was charged twice this month'           -> billing
'The export button throws a 500 error'     -> bug
'Could you add dark mode?'                 -> feature
```

No training data was needed: the label descriptions act as anchors. For higher accuracy, embed 20 labelled examples per class and train a logistic regression on the vectors.

## Pitfalls

- **Mixing models or versions.** Vectors from different models are incomparable. Store the model name and dimension with every vector, and re-embed everything when you change either.
- **Forgetting `input_type` or prefixes.** Asymmetric models lose accuracy if queries and documents are embedded the same way. Read the model card.
- **Over-trusting similarity thresholds.** Scores are not calibrated across models or domains. Tune thresholds on labelled examples from your own data.
- **Embedding huge texts.** Input beyond the model limit is truncated or rejected, and long chunks blur many topics into one vector. Chunk first (see [[advanced-rag]]).
- **Expecting exact matching.** Embeddings blur identifiers, numbers and negation. Add keyword search for codes and names.
- **Truncating dimensions without renormalising.** Shortened vectors have length below 1, which skews dot-product ranking. Normalise after truncating, or use the provider's dimension parameter.
- **Choosing a model by leaderboard alone.** Public benchmarks differ from your domain. Evaluate recall@k on your own queries.

> **Note:** Embeddings capture topical similarity, not truth or relevance to a specific question. Two sentences that contradict each other can have a very high cosine similarity because they are about the same subject.

## Revision questions

<details>
<summary>What is an embedding, and why does cosine similarity work for comparing texts?</summary>

An embedding is a fixed-length numeric vector from an embedding model, trained so that semantically similar texts get vectors pointing in similar directions. Cosine similarity measures the angle between vectors and ignores their length, so a short query and a long passage can still be compared fairly.

</details>

<details>
<summary>If vectors are normalised to length 1, how do dot product, cosine and Euclidean distance relate?</summary>

They give the same ranking: for unit vectors, cosine equals the dot product, and Euclidean distance is a monotonic function of it (squared distance = 2 - 2 * cosine). So you can use the cheapest, the dot product.

</details>

<details>
<summary>Why must documents and queries use the same embedding model?</summary>

Each model defines its own vector space, so coordinates from different models mean different things. Mixing them makes similarity scores meaningless, and you would need to re-embed the whole corpus after changing models.

</details>

<details>
<summary>How would you choose between two embedding models for a support-ticket search feature?</summary>

Collect 50 to 200 real queries with their correct tickets, embed with each candidate, and compare recall@k, plus cost, latency, max input length, language support and privacy. Use the MTEB leaderboard only to shortlist.

</details>

<details>
<summary>Name three uses of embeddings other than RAG.</summary>

Clustering to discover topics, classification by nearest label description (or a classifier on the vectors), near-duplicate detection, recommendations and request routing are all common.

</details>

<details>
<summary>What does reducing an embedding's dimension buy you, and what must you remember to do?</summary>

It cuts storage and search cost, at some accuracy loss. Use the provider's dimension option or Matryoshka-trained models, and re-normalise any vector you truncate yourself.

</details>

## Related

- [[rag]] for the full retrieve-then-generate pipeline
- [[vector-databases]] for storing and searching millions of vectors quickly
- [[advanced-rag]] for chunking, hybrid search, reranking and measuring recall@k
- [[tokens-context-windows]] for the token limits that cap embedding input
- [[evals]] for building the test sets used to compare models
