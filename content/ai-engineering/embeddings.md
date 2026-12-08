---
title: "Embeddings and semantic similarity"
summary: "What embeddings are, how cosine similarity measures meaning, how to choose an embedding model (Voyage, OpenAI, open-source), what dimensions and normalisation mean, and uses beyond RAG such as clustering and classification."
parent: rag
order: 10
level: beginner
tags: [ai-engineering, rag, embeddings, search]
updated: 2026-12-08
sources:
  - https://platform.claude.com/docs/en/build-with-claude/embeddings
  - https://www.sbert.net/
  - https://developers.openai.com/api/docs/guides/embeddings
  - https://docs.voyageai.com/docs/embeddings
  - https://huggingface.co/spaces/mteb/leaderboard
---

## TL;DR

An **embedding** is a list of numbers (a **vector**) that an **embedding model** produces from a piece of text so that texts with similar meaning get vectors that point in similar directions. You compare vectors with **cosine similarity** to find "things about the same idea" without sharing any words. Embeddings power semantic search and RAG, and also clustering, classification, deduplication and recommendations.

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

## Explained simply

Imagine a giant map of ideas. A cartographer (the embedding model) reads any sentence and puts a pin on the map. Sentences about cooking pasta cluster in one neighbourhood, sentences about tax law in another, and "I forgot my login" lands right next to "How do I reset my password?" even though the words differ.

Your map has hundreds or thousands of directions instead of two, so the pin's position is a long list of coordinates; that list is the embedding. To find related texts you pin the question on the map and look at its nearest neighbours. **Cosine similarity** asks only "how closely do these two arrows point the same way?" and ignores how long the arrows are, which is exactly what you want when comparing a one-line question with a long paragraph.

The cartographer must be the same person for both pins. If you use one cartographer for your documents and another for your questions, the coordinates mean different things and the nearest neighbours are nonsense.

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
