---
title: "Tokens, context windows and sampling"
summary: "How text becomes tokens (BPE), how to count them, what a context window holds, why input and output tokens are priced differently, what temperature, top_p and max_tokens do, and why long contexts degrade (context rot)."
parent: ai-fundamentals
order: 20
level: beginner
tags: [ai-engineering, llm, tokens, context-window, sampling]
updated: 2026-12-08
sources:
  - https://platform.claude.com/docs/en/build-with-claude/token-counting
  - https://platform.claude.com/docs/en/build-with-claude/context-windows
  - https://platform.claude.com/docs/en/models/opus-5-5/migration-guide
  - https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents
  - https://arxiv.org/abs/1508.07909
  - https://github.com/openai/tiktoken
---

## TL;DR

A model never sees letters or words, only **tokens**: integer IDs for chunks of text produced by a **tokenizer** (usually **byte-pair encoding**, BPE). Everything you pay for, and every limit you hit, is measured in tokens: the **context window** caps input plus output together, input and output tokens are billed at different rates, and `max_tokens` caps the reply. **Sampling parameters** such as temperature and top_p control how randomly the next token is picked, and even inside the window, very long contexts make models less reliable (**context rot**).

## Core idea

### Why tokens exist

A neural network works on numbers. To feed it text you need a fixed vocabulary that maps text pieces to integers. There are three obvious choices:

| Unit | Vocabulary size | Problem |
| --- | --- | --- |
| Characters | Tiny (hundreds) | Sequences get very long; each character carries little meaning. |
| Whole words | Huge (millions) | Cannot represent new words, typos, names or code identifiers. |
| **Subwords** (tokens) | Medium (tens of thousands to ~200K) | Common words are one token, rare words split into reusable pieces. |

Modern LLMs use subwords. `the` is one token; `unbelievably` might be several; a random string like `x7Qz9` becomes many tiny tokens. For English prose, one token is about 4 characters or 0.75 words; code, non-English text and emoji need more.

### Byte-pair encoding (BPE)

**Byte-pair encoding** builds the vocabulary from data. The algorithm (Sennrich et al., 2016, adapted from a compression technique):

1. Start with every individual character (or byte) as its own token.
2. Count every adjacent pair of tokens in a large training corpus.
3. Merge the most frequent pair into a new single token and record the merge rule.
4. Repeat until the vocabulary reaches the target size (for example 100K entries).

To tokenize new text, the tokenizer replays the learned merges in order. Many production tokenizers work on raw **bytes**, so any input (emoji, unknown scripts) can be represented.

Consequences you will notice in practice:

- A leading space is usually part of the token: ` hello` and `hello` differ, and so do `Python` and `python`.
- Numbers split into chunks, one reason models are shaky at digit arithmetic and letter counting.
- **Each model family has its own tokenizer.** The same text yields different token counts on different providers, and even between model generations of the same provider. Anthropic's docs note that Claude Opus 4.7 and later models (including the current Claude 5 family) use a newer tokenizer that can produce up to roughly 35% more tokens for the same text than earlier models, depending on content. Never reuse token counts across models when estimating cost or window fit.

### Counting tokens

Three ways, from approximate to exact:

- **Rule of thumb**: characters divided by 4 for English.
- **Local tokenizer library** (`tiktoken` for OpenAI models, `transformers` for open models). Exact for those models, not for Claude.
- **Provider endpoint**: for Claude, `POST /v1/messages/count_tokens` takes the same inputs as a normal request (system prompt, messages, tools, images, PDFs) and returns `input_tokens`. It is free, rate limited separately from message creation, and uses the tokenizer of the `model` you pass. Treat the number as a very accurate estimate; it can differ slightly from the final billed usage.

After a real request, the response's `usage` object is the ground truth: `input_tokens`, `output_tokens`, and cache fields when prompt caching is used (see [[streaming-and-caching]]).

### The context window

The **context window** is the maximum number of tokens the model can attend to in one request. It holds everything: system prompt, tool definitions, the whole conversation history, any documents you attached, and the reply being generated. Current Claude models offer a window of up to 1M tokens and long outputs (the Models API reports `max_input_tokens` and `max_tokens` per model, so read them there instead of hard-coding).

Two things surprise beginners:

1. **The API is stateless.** The model has no memory between calls. A chat feels continuous only because your code re-sends the entire history each turn, so input tokens grow every turn and the bill per turn grows with them.
2. **Output counts against the window.** If the window is W, your input is I, then the room for the answer is at most W - I. Some models also use tokens to "think" before answering; on current Claude models thinking is adaptive and thinking tokens are billed as output tokens even when the thinking text is not returned.

```mermaid
flowchart LR
  subgraph W["Context window"]
    direction LR
    S["System prompt"] --> T["Tool definitions"]
    T --> H["History and documents"]
    H --> U["New user message"]
    U --> O["Model output"]
  end
  IN["Input tokens"] -.-> S
  IN -.-> U
  OUT["Output tokens"] -.-> O
```

When history outgrows the window, drop old turns, **summarise** them or store notes outside the conversation. Choosing what goes into the window is called **context engineering**.

### Input vs output tokens and pricing

LLM APIs bill per token, usually quoted per million tokens (MTok), with separate rates:

| Token type | Why priced differently |
| --- | --- |
| Input (prompt) | Processed in parallel in one pass, so it is cheap per token. |
| Output (completion) | Generated one token at a time, each needing a full forward pass, so it costs several times more per token and is also slow. |
| Cached input (read) | Reusing an already-processed prefix is much cheaper than reprocessing it. |
| Cache write | Slightly more than normal input, paid once to create the cache. |

Rates change with every model release, so always read the provider's pricing page rather than memorising numbers. The formula is stable:

```text
cost = input_tokens * input_rate + output_tokens * output_rate
       (+ cache_write_tokens * write_rate + cache_read_tokens * read_rate)
```

Levers: shorter prompts, caching stable prefixes, batch APIs, smaller models (see [[llm-observability-cost]]).

### Controlling output length: max_tokens

`max_tokens` is a hard cap on generated tokens. It is a limit, not a target: the model usually stops earlier on its own. If it hits the cap mid-sentence, the response's `stop_reason` is `max_tokens` (instead of `end_turn`) and the text is simply cut off. Set it high enough for the longest legitimate answer, and check `stop_reason` in code.

### Sampling: how the next token is chosen

At each step the model produces a score (**logit**) for every token in its vocabulary. A **softmax** function turns scores into probabilities; then one token is **sampled**. Three common knobs reshape that choice:

- **Temperature**: divides the logits before softmax. Low values (near 0) sharpen the distribution so the top token almost always wins (focused, repeatable); high values flatten it (varied, riskier). Temperature 0 is "greedy" decoding.
- **top_p** (nucleus sampling): keep only the smallest set of top tokens whose probabilities add up to p, renormalise, sample from those. It cuts off the long tail of unlikely tokens.
- **top_k**: keep only the k most probable tokens.

```mermaid
flowchart LR
  A["Logits for every token"] --> B["Divide by temperature"]
  B --> C["Softmax to probabilities"]
  C --> D["Filter with top_k or top_p"]
  D --> E["Sample one token"]
  E --> F["Append and repeat"]
```

Important version note: these knobs are provider and model dependent. Anthropic's current models (Claude Opus 4.7 and later, including the Claude 5 family) no longer accept custom `temperature`, `top_p` or `top_k`; the migration guide says to omit them and steer behaviour with prompting (and, for reasoning depth, the effort setting). Even where temperature 0 is allowed, it never guaranteed identical outputs. Older Claude models, OpenAI models and open-source models served by vLLM or llama.cpp still expose them, so you need to understand them, but check the docs for your exact model before sending them. For consistent structure, use [[structured-output]] and clear prompts instead of low temperature.

### Context rot and long-context behaviour

A big window does not mean uniform quality across it. **Context rot** is the observed decline in accuracy, recall and instruction-following as the amount of context grows, even when the answer is present. Contributing effects:

- **Lost in the middle**: facts placed in the middle of a long prompt are recalled less reliably than facts at the start or end.
- **Distractors**: near-miss passages that look relevant pull the model off course; every extra token competes for attention.
- **Instruction drift**: in long agent sessions, early instructions get diluted by tool results.
- **Cost and latency** grow with every token you add.

Anthropic's engineering guidance treats context as a finite resource with diminishing returns: use the smallest set of high-signal tokens that gets the job done. Tactics: documents first and question last, quote relevant passages before answering, retrieve only what is needed (see [[rag]] and [[advanced-rag]]), and summarise old turns.

## Explained simply

Think of a bookshelf-sized notepad with a fixed number of squares. Every square holds one **token**. Before the model reads your text, a clerk (the tokenizer) cuts it into pieces from a standard catalogue of 100,000 or so pieces: common words are one piece, rare words are several. You are charged per square used, and writing squares (the model's answers) costs more than reading squares (your prompt) because writing is done one square at a time.

The notepad is the **context window**. Instructions, chat so far, pasted documents and the answer must all fit on it. The model has no memory outside it, so each turn you hand over the whole notepad again.

**Temperature** is how adventurous the writer is when choosing the next square. At low temperature they always pick the most obvious next piece; at high temperature they sometimes pick a surprising one. **top_p** says "only consider the likeliest pieces that together cover 90% of the odds". **max_tokens** is a timer: stop writing after this many squares.

**Context rot** is what happens when the notepad is crammed: the reader skims, loses track of the middle pages and gets distracted by irrelevant notes. A tidy half-full notepad beats an overstuffed one.

## Example

### Example 1: Watch BPE learn its vocabulary

A tiny pure-Python BPE trainer (no libraries) shows how frequent pairs become tokens.

```python
# bpe.py - run with: python3 bpe.py
from collections import Counter

corpus = "low low low low low lower lower newest newest newest newest newest newest widest widest widest"
words = [list(w) + ["</w>"] for w in corpus.split()]   # characters plus an end-of-word marker

def pair_counts(words):
    counts = Counter()
    for w in words:
        for a, b in zip(w, w[1:]):          # every adjacent pair of symbols
            counts[(a, b)] += 1
    return counts

def merge(words, pair):
    out = []
    for w in words:
        i, new = 0, []
        while i < len(w):
            if i < len(w) - 1 and (w[i], w[i + 1]) == pair:
                new.append(w[i] + w[i + 1])  # fuse the pair into a single new token
                i += 2
            else:
                new.append(w[i])
                i += 1
        out.append(new)
    return out

for step in range(1, 7):
    counts = pair_counts(words)
    best = max(counts, key=lambda p: (counts[p], p))   # most frequent pair, ties alphabetical
    words = merge(words, best)
    print(f"merge {step}: {best} (count {counts[best]})")

print(words[0], words[-1])   # first word ("low") and last word ("widest")
```

Expected output:

```text
merge 1: ('t', '</w>') (count 9)
merge 2: ('s', 't</w>') (count 9)
merge 3: ('e', 'st</w>') (count 9)
merge 4: ('o', 'w') (count 7)
merge 5: ('l', 'ow') (count 7)
merge 6: ('w', 'est</w>') (count 6)
['low', '</w>'] ['w', 'i', 'd', 'est</w>']
```

The suffix `est</w>` was learned as one token because `newest` and `widest` share it, while `low` became a token because it is frequent. Real tokenizers do the same with billions of words and 100K merges.

### Example 2: Count tokens, call Claude and compute cost

```bash
pip install anthropic tiktoken
export ANTHROPIC_API_KEY=sk-ant-...
```

```python
# count_and_cost.py
import anthropic, tiktoken

text = "Hello, world!"

# Local, exact for OpenAI's cl100k_base tokenizer (NOT for Claude)
enc = tiktoken.get_encoding("cl100k_base")
print("tiktoken tokens:", len(enc.encode(text)))
print("pieces:", [enc.decode([t]) for t in enc.encode(text)])   # show each token as text

client = anthropic.Anthropic()
messages = [{"role": "user", "content": text}]

# Free endpoint: counts using the tokenizer of the model you pass
count = client.messages.count_tokens(model="claude-opus-5-5", messages=messages)
print("claude input tokens (estimate):", count.input_tokens)

resp = client.messages.create(model="claude-opus-5-5", max_tokens=200, messages=messages)
u = resp.usage
print("usage:", u.input_tokens, "in /", u.output_tokens, "out, stop_reason =", resp.stop_reason)

# Rates are placeholders: copy the real per-million-token rates from the pricing page
IN_RATE, OUT_RATE = 0.0, 0.0   # dollars per 1M tokens
cost = (u.input_tokens * IN_RATE + u.output_tokens * OUT_RATE) / 1_000_000
print(f"cost = ${cost:.6f}")
```

Expected output (the tiktoken lines are stable; the Claude numbers are illustrative and vary by model, tokenizer version and reply):

```text
tiktoken tokens: 4
pieces: ['Hello', ',', ' world', '!']
claude input tokens (estimate): 10
usage: 10 in / 21 out, stop_reason = end_turn
cost = $0.000000
```

The Claude count includes a few tokens of message framing and will not match `tiktoken`: the Claude number must come from the Claude endpoint, never from another vendor's tokenizer. Note that ` world` carries its leading space.

### Example 3: See temperature and top_p reshape probabilities

This is a self-contained simulation of the sampling step, so you can see the effect even though current Claude models ignore these parameters.

```python
# sampling.py - run with: python3 sampling.py
import math

logits = {"Paris": 5.0, "Lyon": 3.0, "Berlin": 2.5, "pizza": 0.5}   # scores for the next token

def softmax(logits, temperature=1.0):
    scaled = {t: v / temperature for t, v in logits.items()}   # temperature divides the logits
    m = max(scaled.values())
    exps = {t: math.exp(v - m) for t, v in scaled.items()}     # subtract the max for stability
    z = sum(exps.values())
    return {t: e / z for t, e in exps.items()}

def top_p_filter(probs, p):
    kept, total = {}, 0.0
    for tok, pr in sorted(probs.items(), key=lambda kv: -kv[1]):
        kept[tok] = pr
        total += pr
        if total >= p:        # stop once the cumulative probability reaches p
            break
    z = sum(kept.values())
    return {t: pr / z for t, pr in kept.items()}   # renormalise what is left

for temp in (0.2, 1.0, 2.0):
    print(f"T={temp}:", {t: round(p, 3) for t, p in softmax(logits, temp).items()})

print("top_p=0.9:", {t: round(p, 3) for t, p in top_p_filter(softmax(logits, 1.0), 0.9).items()})
```

Expected output:

```text
T=0.2: {'Paris': 1.0, 'Lyon': 0.0, 'Berlin': 0.0, 'pizza': 0.0}
T=1.0: {'Paris': 0.814, 'Lyon': 0.11, 'Berlin': 0.067, 'pizza': 0.009}
T=2.0: {'Paris': 0.568, 'Lyon': 0.209, 'Berlin': 0.163, 'pizza': 0.06}
top_p=0.9: {'Paris': 0.881, 'Lyon': 0.119}
```

Low temperature makes Paris near-certain; high temperature gives `pizza` a 6% chance of being chosen; top_p 0.9 removes `Berlin` and `pizza` entirely and renormalises.

## Pitfalls

- **Using the wrong tokenizer to count.** `tiktoken` numbers do not match Claude's. Use `count_tokens` with the exact model ID you will call, and recount when you switch models.
- **Assuming 1 word = 1 token.** Code, JSON and non-English text cost far more. Measure real samples before budgeting.
- **Forgetting that history is re-sent.** A 30-turn chat with 500-token turns sends tens of thousands of input tokens on the last turn. Trim, summarise or cache the stable prefix.
- **Setting `max_tokens` too low.** Truncated JSON or half sentences are the symptom. Check `stop_reason == "max_tokens"` and either raise the cap or ask for shorter output.
- **Sending `temperature`, `top_p` or `top_k` to a model that rejects them.** Current Claude models return a 400 error for these; remove the parameters and use prompts and structured output for consistency.
- **Filling the window because you can.** More context raises cost, latency and distractor risk. Retrieve or compact, and measure with [[evals]].
- **Expecting temperature 0 to be deterministic.** Floating-point and batching details can change outputs. Do not test for byte-identical replies.

> **Note:** Tokens are the unit of cost, speed and limits. Before any design decision (what to include, which model, whether to cache), estimate the token count with the right tokenizer and read the `usage` object after real calls.

## Revision questions

<details>
<summary>What is a token, and why do LLMs use subword tokens rather than words or characters?</summary>

A token is an integer ID for a chunk of text from the tokenizer's fixed vocabulary. Subwords strike a balance: common words stay as one token (short sequences), while rare or new words split into reusable pieces, so nothing is out of vocabulary and the vocabulary stays manageable.

</details>

<details>
<summary>Explain how byte-pair encoding builds its vocabulary.</summary>

Start with single characters or bytes, repeatedly count adjacent pairs across a large corpus, merge the most frequent pair into a new token and record the rule, until the vocabulary reaches the target size. Tokenizing new text replays those merges in order.

</details>

<details>
<summary>Why can you not use tiktoken to estimate Claude costs, and what should you use?</summary>

Each model family has its own tokenizer, so counts differ (newer Claude models also tokenize differently from older ones). Use Claude's `count_tokens` endpoint with the target model ID before the call, and the `usage` object after it.

</details>

<details>
<summary>Why are output tokens priced higher than input tokens?</summary>

Input is processed in one parallel pass, whereas output is generated one token at a time, each requiring a full forward pass through the model. That sequential work is slower and more expensive per token.

</details>

<details>
<summary>What do temperature and top_p do, and what is the current situation on Claude's newest models?</summary>

Temperature rescales logits so the distribution is sharper (low) or flatter (high); top_p samples only from the smallest set of tokens whose probabilities sum to p. On Claude Opus 4.7 and later, including the Claude 5 family, you must omit temperature, top_p and top_k (they cause a 400 error) and steer with prompts instead.

</details>

<details>
<summary>A 900K-token prompt fits in the window but answers are worse than with 20K tokens. Why, and what do you do?</summary>

Context rot: accuracy and instruction following degrade with length because of distractors, lost-in-the-middle effects and diluted attention. Retrieve only the relevant passages, place documents before the question, summarise old turns, and verify with an eval comparing the long and short versions.

</details>

## Related

- [[ai-fundamentals]] for the broader mental model of LLMs
- [[claude-api]] and [[messages-api-basics]] for `max_tokens`, `usage` and `stop_reason` in real requests
- [[streaming-and-caching]] for caching stable prefixes to cut input cost
- [[embeddings]] for how text becomes vectors for search
- [[advanced-rag]] for keeping context small and relevant
- [[llm-observability-cost]] for tracking token spend in production
