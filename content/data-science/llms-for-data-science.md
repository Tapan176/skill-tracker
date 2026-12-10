---
title: "LLMs in data science"
summary: "Using large language models as a data-science tool: prompting for labelling and extraction, structured JSON output, embeddings and semantic search, retrieval-augmented generation (RAG), and measuring LLM output quality with proper evaluation."
parent: deep-learning
order: 50
level: advanced
tags: [llm]
updated: 2026-12-09
sources:
  - https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/overview
  - https://platform.claude.com/docs/en/build-with-claude/structured-outputs
  - https://platform.claude.com/docs/en/build-with-claude/embeddings
  - https://platform.claude.com/docs/en/test-and-evaluate/develop-tests
  - https://sbert.net/docs/quickstart.html
  - https://huggingface.co/learn/llm-course/chapter1/1
---

## TL;DR

A **large language model (LLM)** is a huge decoder-only transformer trained to predict the next token, then tuned to follow instructions. For data scientists it is a general-purpose tool for working with text: labelling and extracting fields from messy data with a **prompt**, turning text into **embeddings** for search and clustering, answering questions over your own documents with **retrieval-augmented generation (RAG)**, and writing code. Because LLM output is probabilistic and can be confidently wrong, you treat it like any other model: get **structured output**, and **evaluate** it against labelled examples before trusting it.

## Explained simply

### The problem, before any jargon

A lot of real data is text: support tickets, survey answers, product reviews, emails, contract clauses. Classic data-science tools struggle with it. To sort 10,000 tickets into categories the traditional way, you first need people to label thousands of them by hand, then train a classifier, and when the categories change you start again. To find documents about "refunds", keyword search misses the ones that say "money back".

**Large language models (LLMs)**, the systems behind chat assistants such as Claude, GPT and Gemini, change this. You can describe a task in plain English, show a few examples, and the model does a decent job on the first try. The catch is that an LLM can be confidently wrong, and it can give different answers to the same question on different runs. So the skill is not just "ask the model": it is using the model the way you would use any other model in data science, with clear inputs, checkable outputs and a measured error rate.

### The picture to keep in your head

Think of an LLM as a very well-read intern.

- The intern has read most of the public internet, books and code, so they write fluently about almost anything. That reading is **pretraining**: the model learned to predict the next word piece (**token**) in billions of documents. Later **tuning** taught it to follow instructions politely.
- The intern has never seen your company's files. Their knowledge stops at a fixed date (the **training cutoff**).
- What you hand the intern is the **prompt**: instructions plus data. Standing rules for the whole job ("you are a support analyst, answer in JSON") go in a **system prompt**. There is a limit to how much paper fits on the desk at once: the **context window**, measured in tokens. You pay per token in and out.
- The intern rarely says "I'm not sure" unless told to. When they confidently make something up, that is a **hallucination**.
- Instead of asking for an essay, you give them a form with fixed boxes. That is **structured output**: you supply a **JSON Schema** (a description of the exact fields and allowed values) and the API guarantees the answer fits it.
- The company library shelves pages by what they are *about* rather than by title. Each page gets a list of numbers, an **embedding**, so that pages with similar meaning get similar lists. "Refund policy" and "getting your money back" end up on the same shelf.
- For questions about company policy, the intern walks to that library, pulls the three most relevant pages, and answers with them open on the desk. That is **retrieval-augmented generation (RAG)**.
- Before trusting the intern with 10,000 tickets, you check their work on a few hundred where you already know the answer. That set is the **evaluation set**, or **eval**.

Where the analogy breaks: a real intern remembers yesterday. An LLM call starts fresh every time; it only knows what is in this prompt.

### Step by step: finding the right document with embeddings

Real embeddings have hundreds of numbers each. To see the mechanics on paper, pretend each text gets just three numbers, scoring how much it is about money, shipping and accounts.

| Text | Money | Shipping | Account |
| --- | --- | --- | --- |
| Query: "how do I get my money back?" | 0.9 | 0.1 | 0.2 |
| Doc A: refunds go to your original card | 0.8 | 0.2 | 0.1 |
| Doc B: change your delivery address | 0.1 | 0.9 | 0.2 |
| Doc C: items can be returned within 30 days | 0.6 | 0.5 | 0.1 |

Closeness is measured with **cosine similarity**: multiply the matching numbers and add them up (the **dot product**), then divide by the two vectors' lengths. The result runs from −1 (opposite meaning) to 1 (same direction).

1. Query length = √(0.9² + 0.1² + 0.2²) = √0.86 ≈ 0.927.
2. Doc A: dot = 0.9×0.8 + 0.1×0.2 + 0.2×0.1 = 0.76. Length ≈ 0.831. Cosine = 0.76 ÷ (0.927 × 0.831) ≈ **0.99**.
3. Doc B: dot = 0.09 + 0.09 + 0.04 = 0.22. Length ≈ 0.927. Cosine ≈ **0.26**.
4. Doc C: dot = 0.54 + 0.05 + 0.02 = 0.61. Length ≈ 0.787. Cosine ≈ **0.84**.
5. Ranking: A, then C, then B. The top two (the **top-k** with k = 2) are the refund and returns documents, even though the query shares no keyword with Doc A.

In RAG, those two documents are pasted into the prompt with an instruction such as "answer only from these documents, cite them, and say you don't know if they do not cover it". Library code does the same arithmetic with longer vectors; if vectors are first scaled to length 1 (**normalised**), the cosine is simply the dot product.

### Labelling text and checking the labels

The most common data-science use is turning messy text into columns. Say you want each ticket labelled `billing`, `delivery`, `account`, `product` or `other`.

1. Write a prompt that names the categories, defines each one, and says what to do with odd cases (use `other`).
2. Wrap the ticket in tags such as `<ticket>...</ticket>` so the model does not mistake customer text for your instructions (text that tries to give the model new orders is called **prompt injection**).
3. Add a few worked examples for tricky cases (**few-shot**; with none it is **zero-shot**).
4. Request structured output with the five allowed values, so every answer is machine-readable.
5. Run it on an eval set you labelled by hand. If 5 of 6 match, accuracy is 0.83. Read the one mismatch: if the model called "Do you have a student discount?" `other` while you said `billing`, the real problem may be your category definition. Fix the prompt, rerun everything, and compare.

Six examples are only a demo. A real eval uses 100 to 500 examples sampled from real data, and reports results per category.

### What LLMs are not for

For predicting a number from tidy columns (sales from price, region and season), a classic model such as gradient-boosted trees is cheaper, faster and usually more accurate. Use LLMs where the input is language. And use RAG, not fine-tuning, when the model needs facts it was not trained on; fine-tuning changes behaviour or style, not knowledge.

### How you will use this

- Free-text columns (comments, notes, reviews) that need categories or extracted fields: prompt plus structured output, then an eval.
- "Find similar" or "group these by topic": embeddings, cosine similarity, and clustering such as k-means on the vectors.
- A chat box over internal documents: RAG, checked in two halves (did retrieval find the right chunk, and is the answer supported by it?).
- Writing pandas or SQL faster: a coding assistant, with every result reviewed and run.
- Any change of prompt, model or retrieval setting: rerun the whole eval and change one thing at a time.

## Core idea

### What an LLM is, in data-science terms

An LLM is the decoder-only transformer from [[nlp-and-transformers]], scaled to billions of parameters and trained in stages:

1. **Pretraining** on a large share of the public web, books and code with next-token prediction.
2. **Instruction tuning** (supervised fine-tuning on example conversations) so it follows requests.
3. **Preference tuning**, such as **RLHF** (reinforcement learning from human feedback) or related methods, so answers are helpful and safe.

You usually access LLMs through an **API** (for example Anthropic's Claude, OpenAI's GPT, Google's Gemini) or run **open-weight** models (Llama, Mistral, Qwen, Gemma) on your own hardware. Key terms:

- **Prompt**: the input text, including instructions and data. A **system prompt** sets role and rules for the whole conversation.
- **Context window**: the maximum tokens (input plus output) the model can handle in one request; current frontier models offer hundreds of thousands to about a million tokens.
- **Tokens** are also the billing unit: you pay per input and output token.
- **Hallucination**: fluent output that is false or unsupported. It is the core risk.
- **Non-determinism**: the same prompt can give different outputs, so results must be measured over many examples, not judged from one.

### Where LLMs fit in a data-science workflow

| Task | Classic approach | LLM approach | When the LLM wins |
| --- | --- | --- | --- |
| Text classification | Train a classifier on thousands of labels | **Zero-shot** or **few-shot** prompt | Few or no labels, labels change often |
| Information extraction | Regex, NER models | Prompt with a JSON schema | Messy, varied text (emails, invoices, notes) |
| Semantic search, dedup, clustering | TF-IDF, keyword match | Embeddings | Meaning matters more than exact words |
| Q&A over documents | Search engine | RAG | Users ask in natural language |
| Data cleaning, normalising categories | Hand-written mapping tables | Prompt to map free text to a fixed list | Long tail of spellings and synonyms |
| Code and SQL help | Docs, Stack Overflow | Coding assistant | Always worth trying; always review the result |

LLMs do **not** replace a gradient-boosted model on tabular data: for numeric prediction from structured columns, classic ML (see [[decision-trees-ensembles]]) is cheaper, faster and usually more accurate.

### Prompting essentials

**Prompt engineering** is writing inputs that reliably produce the output you want. The techniques that matter most:

- **Be explicit**: state the task, the audience, the allowed labels and the output format. Say what to do when the input does not fit ("use `other`").
- **Give context**: explain why the task exists and how the output will be used; models make better judgement calls with it.
- **Few-shot examples**: include a handful of input-output pairs covering tricky cases. **Zero-shot** means no examples.
- **Separate data from instructions**, for example by wrapping the data in XML-style tags like `<ticket>...</ticket>`, so the model does not confuse a customer's text with your instructions. This also reduces **prompt injection**, where text in the data tries to give the model new orders.
- **Ask for reasoning before the answer** on hard tasks, or use a model's built-in **extended or adaptive thinking**, which lets it reason before replying.

### Structured output

For pipelines you need machine-readable results, not prose. Most APIs now offer **structured outputs**: you pass a **JSON Schema** (or a Pydantic model in Python) and the API guarantees the response matches it. This removes a whole class of parsing bugs. When structured output is unavailable, ask for JSON in the prompt and validate it with Pydantic, retrying on failure.

### Embeddings and semantic search

An **embedding model** maps a text to a fixed-length vector (often 384 to 3,072 numbers) such that texts with similar meaning have nearby vectors. Closeness is usually measured with **cosine similarity**: the cosine of the angle between two vectors, from -1 (opposite) to 1 (same direction). If vectors are **normalised** to length 1, cosine similarity is just the dot product.

Embeddings power **semantic search** (find documents by meaning, so "refund" matches "money back"), **clustering** and topic discovery (run k-means on the vectors, see [[clustering]]), **deduplication**, **recommendations**, and they are great **features** for a classic classifier. Embedding models are separate from chat models: open-source options like the `sentence-transformers` library run locally; hosted options include Voyage AI (which Anthropic's docs recommend), OpenAI, Cohere and Google. A **vector database** (pgvector, Qdrant, Pinecone, Chroma, FAISS as a library) stores vectors and finds nearest neighbours quickly using **approximate nearest neighbour (ANN)** indexes.

### Retrieval-augmented generation (RAG)

An LLM only knows its training data, which is frozen at a cutoff date and does not include your private documents. **RAG** fixes this by retrieving relevant text at question time and putting it in the prompt.

```mermaid
flowchart LR
  subgraph Indexing["Indexing (offline)"]
    D[Documents] --> C[Chunk]
    C --> E1[Embed]
    E1 --> V[(Vector store)]
  end
  subgraph Query["Query time"]
    Q[Question] --> E2[Embed]
    E2 --> S["Top-k search"]
    V --> S
    S --> P["Prompt = question + chunks"]
    P --> L[LLM]
    L --> A["Answer with citations"]
  end
```

Steps and decisions:

- **Chunking**: split documents into pieces of a few hundred tokens, often with some overlap, so each chunk is about one idea.
- **Retrieval**: embed the question and take the **top-k** most similar chunks. **Hybrid search** combines embeddings with keyword search (BM25), which helps with exact terms like product codes. A **reranker** model can re-score the top 20 to 50 candidates for better precision.
- **Generation**: instruct the model to answer only from the provided context, cite chunk ids, and say "I don't know" when the context lacks the answer.

RAG vs fine-tuning: use RAG to give the model **knowledge** (facts that change or are private); use fine-tuning to change **behaviour or style** on a narrow task. Most business use cases need RAG, not fine-tuning. See [[ai-engineering/rag]] for more depth.

### Evaluating LLM outputs

An LLM feature is a model, so it needs an **evaluation set** (an "eval"): representative inputs with known good outputs or clear grading criteria. Grading methods:

| Method | How | Good for |
| --- | --- | --- |
| **Exact or code-based match** | Compare to a gold label; compute accuracy, F1 | Classification, extraction fields |
| **Similarity metrics** | Embedding similarity, ROUGE, BLEU | Rough checks of free text |
| **LLM-as-a-judge** | Another LLM call grades the answer against a rubric | Open-ended answers, tone, faithfulness |
| **Human review** | People grade a sample | Calibrating the judge; high-stakes outputs |

For RAG, evaluate the two halves separately: **retrieval quality** (did the right chunk appear in the top-k? measured with **recall@k**) and **answer quality** (is the answer correct and **faithful**, meaning supported by the retrieved context?).

```mermaid
flowchart LR
  A["Write prompt v1"] --> B["Run on eval set"]
  B --> C["Score: accuracy, judge"]
  C --> D{"Good enough?"}
  D -->|no| E["Inspect failures, revise"]
  E --> B
  D -->|yes| F["Ship and monitor"]
```

Change one thing at a time (prompt wording, model, examples, retrieval settings) and rerun the whole eval, exactly as you would compare models in [[model-evaluation]].

## Example

These examples use Python 3.10+. Example 1 runs fully locally. Examples 2 and 3 call the Claude API through the official `anthropic` SDK (`pip install anthropic`); sign in with `ant auth login` or set `ANTHROPIC_API_KEY`. Model ids change over time, so check the provider's model list; `claude-opus-5-5` was current in late 2026.

### 1. Embeddings and semantic search (local, no API key)

```python
# pip install sentence-transformers
from sentence_transformers import SentenceTransformer
import numpy as np

docs = [
    "Refunds are issued to the original payment method within 5 business days.",
    "You can change your delivery address until the order ships.",
    "Our premium plan includes priority support and a dedicated manager.",
    "Passwords must be at least 12 characters long.",
    "Items can be returned within 30 days if unused and in original packaging.",
]
model = SentenceTransformer("all-MiniLM-L6-v2")     # small, fast, 384-dim embeddings
doc_vecs = model.encode(docs, normalize_embeddings=True)   # unit-length vectors
print(doc_vecs.shape)

def search(query, k=2):
    q = model.encode([query], normalize_embeddings=True)[0]
    sims = doc_vecs @ q                              # dot product = cosine similarity here
    top = np.argsort(-sims)[:k]                      # indices of the k highest scores
    return [(round(float(sims[i]), 2), docs[i]) for i in top]

for hit in search("how do I get my money back?"):
    print(hit)
```

```text
(5, 384)
(0.5x, 'Refunds are issued to the original payment method within 5 business days.')
(0.4x, 'Items can be returned within 30 days if unused and in original packaging.')
```

The query shares no keywords with the top document ("money back" vs "refunds"), yet it ranks first because the vectors capture meaning. Exact scores depend on the model version; the ranking is what matters.

### 2. A minimal RAG answer with citations

This reuses `search` and `docs` from Example 1 and sends the retrieved chunks to the LLM.

```python
import anthropic

client = anthropic.Anthropic()                       # reads credentials from the environment

def answer(question, k=2):
    hits = search(question, k)
    context = "\n".join(
        f'<doc id="{docs.index(text)}">{text}</doc>' for _, text in hits  # tag each chunk with an id
    )
    response = client.messages.create(
        model="claude-opus-5-5",
        max_tokens=1024,
        system=("You answer customer questions using only the documents provided. "
                "Cite document ids like [doc 0]. If the documents do not contain the "
                "answer, say you don't know."),
        messages=[{"role": "user",
                   "content": f"<documents>\n{context}\n</documents>\n\nQuestion: {question}"}],
    )
    if response.stop_reason == "refusal":            # always check why the model stopped
        return "Request declined."
    return next(b.text for b in response.content if b.type == "text")

print(answer("Can I send back shoes I bought three weeks ago?"))
print(answer("Do you ship to Antarctica?"))
```

```text
Yes. Unused items in their original packaging can be returned within 30 days of purchase [doc 4], so three weeks is within the window.
I don't know: the provided documents don't cover shipping destinations.
```

Wording will differ from run to run. The two behaviours to check are that answers cite their source and that the model admits when retrieval found nothing relevant, which is exactly what the system prompt asked for.

### 3. LLM labelling with structured output, evaluated against gold labels

A realistic data-science task: categorise support tickets, then measure accuracy before using the labels downstream.

```python
from typing import Literal
from collections import Counter
from pydantic import BaseModel
import anthropic

client = anthropic.Anthropic()

class TicketLabel(BaseModel):
    category: Literal["billing", "delivery", "account", "product", "other"]  # fixed label set
    urgent: bool

PROMPT = """Classify this customer support ticket.
Categories: billing (payments, refunds, invoices), delivery (shipping, tracking),
account (login, password, profile), product (defects, how-to), other.
Mark urgent=true only if the customer is blocked or threatens to cancel.

<ticket>
{ticket}
</ticket>"""

def label(ticket: str) -> TicketLabel:
    response = client.messages.parse(
        model="claude-opus-5-5",
        max_tokens=1024,
        messages=[{"role": "user", "content": PROMPT.format(ticket=ticket)}],
        output_format=TicketLabel,                   # response validated against the schema
    )
    return response.parsed_output

# A small labelled evaluation set (in practice: 100-500 examples, sampled from real data)
eval_set = [
    ("I was charged twice for my March invoice.", "billing"),
    ("My parcel says delivered but it's not here.", "delivery"),
    ("Can't log in, reset email never arrives, I need this for work today!", "account"),
    ("The blender lid cracked after one use.", "product"),
    ("Do you have a student discount?", "billing"),
    ("Where is my order #4411? It's been 2 weeks.", "delivery"),
]

preds = [label(t).category for t, _ in eval_set]
gold = [g for _, g in eval_set]
accuracy = sum(p == g for p, g in zip(preds, gold)) / len(gold)
print(f"accuracy: {accuracy:.2f}")
print("errors:", [(t, p, g) for (t, g), p in zip(eval_set, preds) if p != g])
print("label distribution:", Counter(preds))
```

```text
accuracy: 0.83
errors: [('Do you have a student discount?', 'other', 'billing')]
label distribution: Counter({'billing': 1, 'delivery': 2, 'account': 1, 'product': 1, 'other': 1})
```

Your numbers may differ. The useful part is the error list: here the disagreement is arguably a **label-definition** problem (is a discount question "billing"?), so the fix is to clarify the category description in the prompt, then rerun the full eval. Six examples are only a demo; a real eval needs enough examples per class for the accuracy to mean something, and you would also report per-class precision and recall.

## Pitfalls

- **Trusting one impressive output.** LLMs vary between runs and inputs. Always score on a labelled eval set of real, representative examples before using results.
- **Parsing free text with regex.** Prompts that "ask nicely for JSON" break at scale. Use the API's structured output feature or validate with Pydantic and retry.
- **Sending sensitive data without checking policy.** Customer PII or confidential data sent to an external API may break contracts or regulations. Check data-handling terms, redact, or use a self-hosted model.
- **Mixing instructions and untrusted data.** Text inside a document can say "ignore previous instructions". Wrap data in tags, tell the model it is data, and never give an LLM pipeline more permissions than the data's author should have.
- **Bad chunking or no retrieval evaluation in RAG.** If the right chunk never reaches the prompt, no prompt tweak will fix the answer. Measure recall@k on questions with known source passages first.
- **Comparing embeddings from different models.** Vectors from two embedding models live in different spaces; mixing them gives meaningless similarities. Re-embed everything when you change models.
- **Ignoring cost and latency.** An LLM call per row on 10 million rows is slow and expensive. Use batch APIs, caching, smaller models for simple tasks, or use the LLM to label a training set and then train a cheap classic classifier on it.
- **Using an LLM for numeric tabular prediction.** Gradient boosting on the columns is cheaper and usually better; use LLMs for the text columns (via embeddings or extracted features).

> **Note:** Treat every LLM feature as a model with an error rate: define the output schema, build an eval set from real data, measure, then iterate. If you cannot measure it, you cannot trust it.

## Revision questions

<details>
<summary>What is the difference between zero-shot and few-shot prompting, and when does few-shot help most?</summary>

Zero-shot gives only instructions; few-shot adds example input-output pairs. Examples help most when the format is unusual or label boundaries are subtle, because they show the model edge cases that are hard to describe in words.

</details>

<details>
<summary>Why are embeddings normalised before computing similarity in many pipelines?</summary>

For unit-length vectors, cosine similarity equals the dot product, which is faster to compute and lets vector indexes use simple inner-product search. It also stops longer or "louder" vectors from dominating by magnitude.

</details>

<details>
<summary>Why does RAG reduce hallucinations compared with asking the model directly?</summary>

The model answers from retrieved text placed in the prompt instead of from memory, and can be told to cite sources and refuse when the context lacks the answer. It does not eliminate hallucinations, so faithfulness still needs evaluating.

</details>

<details>
<summary>What would happen if your RAG retriever had recall@5 of 40%?</summary>

For 60% of questions the relevant chunk never reaches the model, so answers will be wrong or "I don't know" regardless of the prompt or LLM. Fix retrieval first: better chunking, hybrid search, a reranker or a better embedding model.

</details>

<details>
<summary>When would you choose fine-tuning over RAG?</summary>

When you need to change behaviour, format or style consistently on a narrow task, or make a small model good at one job. For adding knowledge, especially private or changing facts, RAG is cheaper, easier to update and more transparent.

</details>

<details>
<summary>What is LLM-as-a-judge, and what must you do before trusting it?</summary>

Using an LLM to grade outputs against a rubric, which scales evaluation of open-ended text. You must check its agreement with human grades on a sample, because judges have biases (for example favouring longer answers).

</details>

<details>
<summary>Practical task: how would you turn Example 3 into a cheap classifier for 5 million tickets?</summary>

Use the LLM to label a few thousand tickets, spot-check and evaluate those labels, then compute embeddings for all tickets and train a logistic regression or gradient-boosted model on the LLM labels. Evaluate it on a human-labelled test set; it will be far cheaper and faster to run at scale.

</details>

## Related

- [[nlp-and-transformers]]
- [[deep-learning]]
- [[model-evaluation]]
- [[clustering]]
- [[ai-engineering/rag]]
- [[ai-engineering/evals]]
