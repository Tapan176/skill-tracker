---
title: "NLP and transformers"
summary: "How machines read text: tokenisation into subwords, embeddings that turn tokens into vectors, self-attention, the transformer architecture (encoder, decoder, both), and fine-tuning a pretrained model with Hugging Face."
parent: deep-learning
order: 40
level: advanced
tags: [nlp, llm]
updated: 2026-12-06
sources:
  - https://arxiv.org/abs/1706.03762
  - https://huggingface.co/learn/llm-course/chapter1/1
  - https://huggingface.co/docs/transformers/index
  - https://huggingface.co/docs/tokenizers/index
  - https://docs.pytorch.org/docs/stable/generated/torch.nn.functional.scaled_dot_product_attention.html
  - https://web.stanford.edu/~jurafsky/slp3/
---

## TL;DR

**Natural language processing (NLP)** turns text into numbers a model can learn from. Text is split into **tokens** (usually subword pieces), each token becomes a learned vector called an **embedding**, and a **transformer** repeatedly lets every token look at every other token through **self-attention** to build context-aware representations. Instead of training from scratch, you download a **pretrained** transformer (BERT-style for understanding, GPT-style for generating) and **fine-tune** it on your task.

## Core idea

### The NLP pipeline in one picture

```mermaid
flowchart LR
  A["Raw text"] --> B["Tokenizer"]
  B --> C["Token IDs"]
  C --> D["Embedding lookup"]
  D --> E["+ position info"]
  E --> F["Transformer blocks x N"]
  F --> G["Task head"]
  G --> H["Label, span or next token"]
```

Classic NLP tasks include **text classification** (sentiment, spam, topic), **named entity recognition (NER)** (tag people, places, organisations), **question answering**, **summarisation**, **translation** and **text generation**. They all use the pipeline above; only the head at the end changes.

### Tokenisation

A **tokenizer** splits text into units and maps each to an integer **token ID** from a fixed **vocabulary**.

| Approach | "unhappiness" becomes | Pros | Cons |
| --- | --- | --- | --- |
| Word-level | `["unhappiness"]` | Simple | Huge vocabulary; unknown words become `[UNK]` |
| Character-level | `["u","n","h",...]` | Tiny vocabulary, no unknowns | Very long sequences; meaning spread thin |
| **Subword** | `["un","happiness"]` | Balanced; rare words split into known pieces | Splits can look odd |

Almost every modern model uses subword tokenisation. The main algorithms are **Byte-Pair Encoding (BPE)** (used by GPT models: start from bytes or characters and repeatedly merge the most frequent adjacent pair), **WordPiece** (used by BERT, marks word continuations with `##`) and **Unigram / SentencePiece** (used by T5 and many multilingual models). Vocabulary sizes are typically 30,000 to 250,000 tokens.

Tokenizers also add **special tokens**, such as `[CLS]` and `[SEP]` in BERT or an end-of-text token in GPT models, and produce an **attention mask** that marks real tokens (1) versus **padding** (0) added to make sequences in a batch the same length. A tokenizer is tied to its model: always load the one that was trained with it.

### Embeddings

An **embedding** is a dense vector (for example 768 numbers) that represents a token. The model holds an **embedding matrix** of shape `(vocab_size, d_model)`, and token ID `i` simply selects row `i`. These vectors are learned, and tokens used in similar ways end up close together in the vector space.

Older methods like **word2vec** and **GloVe** gave each word one fixed vector, so "bank" had the same vector in "river bank" and "bank loan". Transformers produce **contextual embeddings**: the output vector for "bank" depends on the surrounding words.

Because attention itself ignores order, the model also adds **positional information**: learned position embeddings (BERT, GPT-2) or rotary position embeddings, **RoPE**, which most current open LLMs use.

### Self-attention

**Attention** lets each token build its new representation as a weighted mix of all tokens' information. For every token the model computes three vectors by multiplying its embedding with learned matrices:

- **Query (Q)**: what am I looking for?
- **Key (K)**: what do I contain, for others to match against?
- **Value (V)**: what information do I pass on if selected?

**Scaled dot-product attention** is:

```
Attention(Q, K, V) = softmax(Q K^T / sqrt(d_k)) V
```

The dot product `Q K^T` scores how well each query matches each key. Dividing by `sqrt(d_k)` (the key dimension) keeps scores from growing so large that softmax saturates. Softmax turns each row of scores into weights that sum to 1, and those weights average the value vectors.

In "The animal didn't cross the street because **it** was too tired", attention lets the vector for "it" draw heavily on "animal".

- **Multi-head attention** runs several attention operations (heads) in parallel with different learned projections, so one head can track grammar while another tracks coreference, then concatenates the results.
- **Causal (masked) attention** blocks each token from seeing later tokens, which is required for generating text left to right.
- Attention cost grows with the **square of the sequence length**, which is why models have a maximum **context window**.

### The transformer block

The transformer, introduced in the 2017 paper "Attention Is All You Need", stacks identical **blocks**. Each block has:

1. Multi-head self-attention (tokens exchange information).
2. A position-wise **feed-forward network** (an MLP applied to each token separately).
3. **Residual connections** around both, plus **layer normalisation**.

Unlike older **recurrent neural networks (RNNs)** and **LSTMs**, which read one token at a time, a transformer processes all tokens in parallel during training, which is what made training on huge corpora practical.

### Three families of transformers

```mermaid
flowchart TB
  T[Transformer] --> E["Encoder-only"]
  T --> D["Decoder-only"]
  T --> ED["Encoder-decoder"]
  E --> E1["BERT, RoBERTa, DeBERTa"]
  D --> D1["GPT, Llama, Claude-style LLMs"]
  ED --> ED1["T5, BART"]
```

| Family | Attention | Pretraining objective | Best at |
| --- | --- | --- | --- |
| **Encoder-only** | Bidirectional (sees both sides) | **Masked language modelling**: predict hidden words | Classification, NER, embeddings, search |
| **Decoder-only** | Causal (left only) | **Next-token prediction** | Text generation, chat, general LLMs |
| **Encoder-decoder** | Encoder bidirectional, decoder causal plus cross-attention | Reconstruct or transform text | Translation, summarisation |

### Pretraining, fine-tuning and transfer learning

- **Pretraining**: train on a vast unlabelled corpus with a self-supervised objective (no human labels needed). Expensive, done once by a lab.
- **Fine-tuning**: continue training the pretrained model on your small labelled dataset with a new task **head** (for example a linear layer on the `[CLS]` vector for classification). Cheap, often minutes to hours on one GPU.
- **Parameter-efficient fine-tuning (PEFT)**, such as **LoRA**, freezes the original weights and trains small added matrices instead, cutting memory needs dramatically; it is the usual way to adapt large models.
- For many tasks today you can skip fine-tuning and simply **prompt** a large language model, which is covered in [[llms-for-data-science]].

**Hugging Face** is the main hub and library ecosystem: `transformers` (models and tokenizers), `datasets` (data loading), `tokenizers` (fast tokenizers) and `peft` (LoRA and friends). The examples below use APIs that are stable across recent `transformers` releases.

## Explained simply

Picture a room of people, each holding one word of a sentence on a card. To understand their own word properly, each person can ask the room a question (the query). Everybody holds up a sign describing what they have (the key). The asker pays most attention to people whose sign matches the question, and those people whisper their information (the value). After one round, each person updates their card with what they heard. Repeat this a dozen times (the stacked blocks), and the person holding "bank" now knows whether the sentence is about rivers or money.

Tokenisation is how the sentence gets cut into cards in the first place: common words get their own card, rare ones are cut into familiar pieces like "un" + "believ" + "able". Pretraining is the room spending years reading the whole internet and guessing hidden or next words. Fine-tuning is giving that experienced room one afternoon of examples for your specific job.

## Example

### 1. Self-attention from scratch (NumPy)

Three tokens, random embeddings and projection matrices, so you can see the mechanics. In a real model these matrices are learned.

```python
import numpy as np
np.set_printoptions(precision=2, suppress=True)

rng = np.random.default_rng(0)
tokens = ["the", "cat", "sat"]
d_model = 4
X = rng.normal(size=(3, d_model))                         # one embedding row per token
Wq, Wk, Wv = (rng.normal(size=(d_model, d_model)) for _ in range(3))

Q, K, V = X @ Wq, X @ Wk, X @ Wv                          # project into queries, keys, values
scores = Q @ K.T / np.sqrt(d_model)                       # (3, 3): every token vs every token

def softmax(z):
    z = z - z.max(axis=-1, keepdims=True)                 # subtract max for numerical stability
    e = np.exp(z)
    return e / e.sum(axis=-1, keepdims=True)

weights = softmax(scores)
out = weights @ V                                         # weighted mix of value vectors
print("attention weights (rows sum to 1):\n", weights)
print("output shape:", out.shape)

mask = np.triu(np.ones((3, 3), dtype=bool), k=1)          # True above the diagonal = future tokens
causal = softmax(np.where(mask, -np.inf, scores))         # -inf becomes weight 0 after softmax
print("causal weights:\n", causal)
```

```text
attention weights (rows sum to 1):
 [[0.38 0.3  0.32]
 [0.32 0.21 0.47]
 [0.05 0.01 0.94]]
output shape: (3, 4)
causal weights:
 [[1.   0.   0.  ]
 [0.61 0.39 0.  ]
 [0.05 0.01 0.94]]
```

Row `i` shows how much token `i` attends to each token. With the causal mask, "the" can only see itself, "cat" sees "the" and itself, and the last token sees everything. That mask is the only structural difference between a GPT-style decoder and a BERT-style encoder. In PyTorch, `torch.nn.functional.scaled_dot_product_attention` does this in one optimised call.

### 2. Tokenizers and a ready-made pipeline (Hugging Face)

Install with `pip install transformers torch`. The first run downloads model files from the Hugging Face Hub.

```python
from transformers import AutoTokenizer, pipeline

tok = AutoTokenizer.from_pretrained("bert-base-uncased")
enc = tok("Tokenization is fun!")
print(tok.convert_ids_to_tokens(enc["input_ids"]))     # see the subword pieces
print("attention mask:", enc["attention_mask"])

batch = tok(["short one", "a somewhat longer sentence here"], padding=True)
print([len(ids) for ids in batch["input_ids"]])        # padded to the same length
print(batch["attention_mask"][0])                       # 0s mark padding

clf = pipeline("sentiment-analysis",
               model="distilbert/distilbert-base-uncased-finetuned-sst-2-english")
print(clf(["The delivery was fast and the product works great.",
           "Support never answered my emails."]))
```

```text
['[CLS]', 'token', '##ization', 'is', 'fun', '!', '[SEP]']
attention mask: [1, 1, 1, 1, 1, 1, 1]
[7, 7]
[1, 1, 1, 1, 0, 0, 0]
[{'label': 'POSITIVE', 'score': 0.99...}, {'label': 'NEGATIVE', 'score': 0.99...}]
```

"Tokenization" is not in BERT's vocabulary, so WordPiece splits it into `token` plus the continuation `##ization`. The pipeline wraps tokenizer, model and post-processing (softmax and label lookup) in one call.

### 3. Fine-tuning DistilBERT for sentiment classification

A realistic fine-tune on movie reviews using `transformers`, `datasets` and `evaluate` (`pip install transformers datasets evaluate accelerate torch`). A GPU makes this take minutes; on CPU, shrink the subsets further.

```python
import numpy as np
import evaluate
from datasets import load_dataset
from transformers import (AutoTokenizer, AutoModelForSequenceClassification,
                          TrainingArguments, Trainer, DataCollatorWithPadding)

ckpt = "distilbert/distilbert-base-uncased"
ds = load_dataset("stanfordnlp/imdb")                            # 25k train / 25k test reviews
small_train = ds["train"].shuffle(seed=42).select(range(2000))   # subsample to keep it quick
small_test = ds["test"].shuffle(seed=42).select(range(1000))

tok = AutoTokenizer.from_pretrained(ckpt)
def tokenize(batch):
    return tok(batch["text"], truncation=True, max_length=256)  # cut long reviews
train_tok = small_train.map(tokenize, batched=True)
test_tok = small_test.map(tokenize, batched=True)

model = AutoModelForSequenceClassification.from_pretrained(
    ckpt, num_labels=2, id2label={0: "neg", 1: "pos"}, label2id={"neg": 0, "pos": 1})
# A new, randomly initialised classification head is added: a warning about it is expected.

accuracy = evaluate.load("accuracy")
def compute_metrics(eval_pred):
    logits, labels = eval_pred
    return accuracy.compute(predictions=np.argmax(logits, axis=-1), references=labels)

args = TrainingArguments(
    output_dir="imdb-distilbert",
    learning_rate=2e-5,             # small LR: we are adjusting, not relearning, the weights
    per_device_train_batch_size=16,
    num_train_epochs=2,
    weight_decay=0.01,
    eval_strategy="epoch",          # evaluate at the end of each epoch
    save_strategy="epoch",
    load_best_model_at_end=True,
    report_to="none",               # no external experiment tracker
)
trainer = Trainer(model=model, args=args,
                  train_dataset=train_tok, eval_dataset=test_tok,
                  data_collator=DataCollatorWithPadding(tok),   # pad each batch dynamically
                  compute_metrics=compute_metrics)
trainer.train()
print(trainer.evaluate())
trainer.save_model("imdb-distilbert/best")
tok.save_pretrained("imdb-distilbert/best")
```

```text
{'eval_loss': 0.3..., 'eval_accuracy': 0.86..., 'eval_runtime': ..., 'epoch': 2.0}
```

Even with only 2,000 training reviews, accuracy typically lands in the mid-to-high 0.8s, because the pretrained model already understands English and only needs to learn what "positive review" means. You can load the saved folder with `pipeline("text-classification", model="imdb-distilbert/best")`.

## Pitfalls

- **Using a different tokenizer from the model.** Token IDs mean nothing to a model trained with another vocabulary. Always load both from the same checkpoint name.
- **Silent truncation.** Inputs longer than the model's maximum length (512 tokens for BERT-family models) are cut off with `truncation=True`, possibly removing the important part. Check token lengths, or use chunking or a long-context model.
- **Ignoring the attention mask.** If you pass padded batches without `attention_mask`, the model attends to padding and outputs change. Always pass the tokenizer's full output to the model (`model(**enc)`).
- **Fine-tuning with a large learning rate.** Rates like 1e-3 wreck pretrained weights. Typical fine-tuning rates are 1e-5 to 5e-5 for full fine-tuning (LoRA tolerates higher, around 1e-4 to 2e-4).
- **Picking the wrong family.** A decoder-only chat model is overkill (and slower) for a fixed-label classification task; a fine-tuned encoder is cheaper and often more accurate. Conversely, encoders cannot generate free text.
- **Evaluating on contaminated data.** Public benchmarks may have been in the pretraining corpus. Hold out your own fresh, in-domain test set.
- **Treating token count as word count.** English averages roughly 1.3 tokens per word with typical tokenizers, and other languages or code can use far more. Budget context and cost in tokens.

> **Note:** Attention is just "a learned, content-based weighted average". Once you see `softmax(Q K^T / sqrt(d)) V` as that, encoders, decoders and LLMs are all the same machine with different masks, sizes and training objectives.

## Revision questions

<details>
<summary>Why do modern models use subword tokenisation rather than whole words or characters?</summary>

Subwords keep the vocabulary manageable while never hitting unknown words: rare words split into known pieces. Words keep sequences short but explode the vocabulary; characters avoid unknowns but make sequences very long.

</details>

<details>
<summary>What do the query, key and value vectors each do in self-attention?</summary>

The query describes what a token is looking for, keys describe what each token offers for matching, and values carry the information that is mixed into the output. Query-key dot products decide the weights; values are what gets averaged.

</details>

<details>
<summary>Why divide by `sqrt(d_k)` in scaled dot-product attention?</summary>

Dot products of long vectors have large magnitude, which pushes softmax into a near one-hot region with tiny gradients. Scaling keeps the scores in a range where softmax and its gradients behave well.

</details>

<details>
<summary>What would happen if you removed positional information from a transformer?</summary>

Attention treats its inputs as a set, so "dog bites man" and "man bites dog" would produce the same token representations (just permuted). The model could not use word order.

</details>

<details>
<summary>When would you pick an encoder-only model over a decoder-only LLM?</summary>

For understanding tasks with fixed outputs, such as classification, NER, or producing embeddings for search, especially at high volume. Encoders are smaller, faster, cheaper, and when fine-tuned are often as accurate or better for these tasks.

</details>

<details>
<summary>What is the difference between pretraining and fine-tuning?</summary>

Pretraining learns general language knowledge from huge unlabelled text with a self-supervised objective and is very expensive. Fine-tuning adapts that pretrained model to a specific task with a small labelled dataset, a new head and a low learning rate.

</details>

<details>
<summary>Practical task: in Example 1, how would you check that the causal mask really blocks the future?</summary>

Assert that every entry above the diagonal is zero: `assert np.allclose(np.triu(causal, k=1), 0)`. You can also change the last token's embedding and confirm rows 0 and 1 of the causal output do not change.

</details>

## Related

- [[deep-learning]]
- [[neural-network-basics]]
- [[pytorch]]
- [[llms-for-data-science]]
- [[ai-engineering/ai-fundamentals]]
- [[ai-engineering/rag]]
