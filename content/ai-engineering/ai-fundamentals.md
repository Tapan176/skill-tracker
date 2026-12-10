---
title: "How LLMs work and where they fail"
summary: "Tokens, context windows, next-token prediction, training stages, hallucination and knowledge cutoffs: a working mental model of large language models and of what they are good and bad at."
parent: null
order: 10
level: beginner
tags: [llm]
updated: 2026-12-09
sources:
  - https://academy.claude.com/courses/ai-capabilities-and-limitations
  - https://platform.claude.com/docs/en/about-claude/glossary
  - https://platform.claude.com/docs/en/build-with-claude/context-windows
  - https://platform.claude.com/docs/en/build-with-claude/token-counting
  - https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-hallucinations
  - https://platform.claude.com/docs/en/models/overview
---

## TL;DR

A **large language model (LLM)** is a program that has learned, from a huge amount of text, to predict the next small piece of text (a **token**) given everything before it. Repeating that prediction over and over produces answers, code and essays. Everything the model "knows" in a request is either baked into its weights during training or sitting in its **context window** right now, and its main failure modes (made-up facts, stale knowledge, arithmetic slips, inconsistency) follow directly from how that prediction works.

## Explained simply

### The problem, before any jargon

Chat assistants feel like they understand you, remember you and look things up. Mostly they do none of those things in the way a person would. If you build with them while holding the wrong mental model, you get surprised in predictable ways: the bot "forgets" what you said, invents a citation with total confidence, gets a long sum wrong, or knows nothing about last week's news. This topic gives you the working model that explains all of those at once.

### The picture to keep in your head

Imagine an extraordinarily well-read assistant who spent years reading almost everything in a giant library, and then the library was taken away.

- What stuck in their head from all that reading is the model's **weights** (also called **parameters**): billions of numbers adjusted during training. There are no books left to check. Facts are not stored as records; they are reconstructed from patterns, which is why the assistant can quote a famous line perfectly and also invent a convincing fake one.
- The date the library was taken away is the **training cutoff**. Anything after it, the assistant simply never read.
- In front of the assistant is a **desk**. This is the **context window**: everything the model can see in one request (instructions, the conversation so far, documents you paste, tool results, and the reply it is writing). Whatever is on the desk, it can read carefully. The desk is large but has a fixed size.
- When you leave the room, the desk is cleared. Each request to the model starts from scratch; the API is **stateless**. A chat app seems to remember only because it puts the whole conversation back on the desk every turn.
- The assistant answers by saying one small piece of text at a time, each time picking a piece that fits what has been said so far. That small piece is a **token**, and the whole program is a **large language model (LLM)**: a program trained to predict the next token.

Where the analogy breaks: a person who is unsure usually hesitates. The model speaks with the same fluent confidence whether it remembers precisely or is guessing.

### Tokens: the currency

A **token** is usually a word, part of a word, a punctuation mark or some spaces. `hello` is one token; `unbelievable` is two or three pieces; a date like `2026-12-06` takes several. A rough rule for English is that one token is about three-quarters of a word, so a 1,500-word document is around 2,000 tokens. Code, numbers and non-English text use more.

Tokens matter because everything is measured in them: how much fits on the desk, how long the reply may be, what you pay and how long you wait. When it matters, measure with the provider's token-counting endpoint instead of guessing.

### Step by step: how one answer gets written

Say the prompt is "The capital of France is". The probabilities below are made up for illustration.

1. The model reads every token on the desk.
2. It outputs a probability for every possible next token. For example: " Paris" 0.92, " a" 0.03, " the" 0.02, and thousands of others sharing the rest.
3. One token is chosen from that list. This step is called **sampling**. Here " Paris" is very likely to be picked.
4. " Paris" is added to the text, and the whole loop runs again with the longer text: now the likely next tokens are "." or ",".
5. The loop stops when the model produces a stop signal or reaches the **max output tokens** limit you set. If it hits the limit, the answer is cut off mid-sentence.

Two consequences follow directly:

- Because step 3 picks from probabilities, the same prompt can give different answers on different runs. This **non-determinism** is normal.
- Each new token depends on all earlier ones. If one early pick is wrong, everything after is built on that mistake, so errors can snowball instead of being corrected.

The model inside is a **neural network** built with an architecture called the **transformer**. Its key trick, **attention**, lets each position look back at every earlier token and weigh how relevant it is. That is why the whole prompt matters, not just its last line.

### How the assistant was trained

Training happens in stages:

- **Pre-training**: predict the next token on a huge amount of text and code. This gives grammar, facts, reasoning patterns and coding ability, but no manners.
- **Fine-tuning**: more training on examples of good assistant answers, so it follows instructions and uses helpful formats.
- **Reinforcement learning from feedback**: outputs are scored (by people, rules or other models) and the model is nudged toward better ones, which shapes helpfulness, honesty and refusals.

### Why it makes things up

A **hallucination** is an answer that sounds fluent and confident but is false: an invented function, a fake reference, a wrong date. It happens because the model is trained to produce a *likely* continuation, and likely is not the same as true. The risk goes up when the topic is rare, recent or very specific, when the question assumes an answer exists ("which page says X?"), and when you ask for exact details such as numbers, quotes or links with no source on the desk.

The fixes all come from the picture: put the source on the desk, ask the model to quote it before answering, say clearly that "I don't know" is acceptable, give it tools (search, code execution, a database) and check what matters.

### What it is good and bad at

- **Usually strong**: drafting, rewriting, summarising and translating; explaining at different levels; writing and reviewing code; pulling fields out of messy text; classifying; brainstorming; copying a format from examples.
- **Usually weak**: exact arithmetic on long numbers; counting characters or words; facts after the cutoff; precise citations and URLs from memory; rare niche facts; giving the identical answer every time; knowing your private data.

Also watch for **sycophancy** (a pull toward agreeing with you), sensitivity to small wording changes, and **prompt injection**: text inside a pasted document or web page that tries to give the model orders.

### How you will use this

- Bot "forgot" something: check that the app resends the conversation history and has not trimmed it.
- Need exact facts: paste the source into the prompt and ask for quotes first.
- Need today's date or recent events: put them in the prompt or enable a search tool.
- Need maths or counting: let code do it, through a tool or your own program.
- Costs or limits creeping up: count tokens, trim old history and set a sensible output limit.
- Reading untrusted text: label it clearly as data, not instructions.

## Core idea

### What an LLM actually is

An LLM is a very large **neural network**: a mathematical function with billions of adjustable numbers called **parameters** (or **weights**). You give it a sequence of tokens and it outputs a probability for every possible next token. Nothing else is happening at the core. There is no database lookup and no hidden search engine unless an application adds one as a **tool**.

The architecture almost every modern LLM uses is the **transformer**. Its key trick is **attention**: when computing the next token, every position can "look at" every earlier position and decide how relevant it is. That is why a model can connect a pronoun at the end of a page to a name at the start, and why the whole prompt matters, not just the last sentence.

### Tokens

A **token** is the unit of text the model reads and writes. It is usually a word, part of a word, a punctuation mark or a chunk of whitespace. A **tokenizer** splits text into tokens and maps each to an integer ID.

| Text | Roughly how it tokenizes |
| --- | --- |
| `hello` | 1 token |
| `unbelievable` | 2 to 3 tokens (`un`, `believ`, `able`) |
| `2026-12-06` | several tokens (digits and dashes) |
| A page of English prose | a few hundred tokens |

Rules of thumb for English: one token is about three-quarters of a word. Code, numbers and non-English text usually use more tokens per character. The exact count depends on the model's tokenizer, so different model generations can count the same text differently. When cost or limits matter, measure with the provider's token-counting endpoint rather than guessing.

Tokens matter because they are the currency of LLMs: **context limits**, **output limits**, **price** and **speed** are all measured in tokens.

### Next-token prediction and sampling

Generation is a loop:

1. The model reads all tokens so far (your prompt plus anything it already wrote).
2. It produces a probability distribution over the next token.
3. One token is picked from that distribution (this step is called **sampling** or **decoding**).
4. The token is appended and the loop repeats until the model emits a stop signal or hits the **max output tokens** you allowed.

Because each step picks from probabilities, the same prompt can give different answers on different runs. This is **non-determinism**, and it is normal. It also explains a subtle failure: once the model writes a wrong token, everything after is conditioned on that mistake, so errors can snowball.

```mermaid
flowchart LR
  P["Prompt tokens"] --> M["Model computes probabilities"]
  M --> S["Pick next token"]
  S --> A["Append to sequence"]
  A -->|not finished| M
  A -->|stop token or limit| O["Final answer"]
```

### How a model is trained

Training happens in stages, and each stage explains some behaviour you see later.

| Stage | What happens | What it gives the model |
| --- | --- | --- |
| **Pre-training** | Predict the next token on a vast corpus of public text, licensed data and code | Grammar, facts, reasoning patterns, coding ability, but no manners |
| **Fine-tuning** | Further training on curated examples of good assistant behaviour | Following instructions, answering in a helpful format |
| **Reinforcement learning from feedback** | The model's outputs are scored (by people, by rules or by other models) and it is nudged toward better ones | Helpfulness, honesty, refusing harmful requests, a consistent character |

The facts a model learned in pre-training are stored implicitly in its weights, not as records it can look up. That is why it can "remember" a famous quote word for word but also confidently invent a plausible-sounding one.

### Knowledge cutoff

Pre-training data stops at some date: the **training cutoff**. The model has no knowledge of events after it unless you put that information in the prompt or give it a tool such as web search. Models also tend to be fuzzy about the last months before their cutoff because less text about recent events existed when the data was collected. Each model's documentation lists its cutoff; check the official models overview rather than asking the model.

### The context window

The **context window** is the maximum number of tokens the model can consider in one request: the system prompt, the whole conversation history, any documents or tool results, and the response it is writing. Think of it as the model's working memory.

Key facts:

- The API is **stateless**. The model does not remember previous requests. A chat app "remembers" because it resends the whole conversation each turn.
- When a conversation grows past the window, something has to give: the app truncates, summarizes (often called **compaction**) or starts fresh.
- Bigger is not automatically better. Models can still miss a detail buried in the middle of a very long input, and every token you send costs money and adds latency.
- As of late 2026, current Claude models offer context windows up to 1 million tokens, while some older ones are 200K. Limits change between model generations, so check the models overview for the model you use.

### What LLMs are good at, and where they fail

| Usually strong | Usually weak or risky |
| --- | --- |
| Drafting, rewriting, summarizing, translating text | Exact arithmetic on long numbers without a tool |
| Explaining concepts at different levels | Facts after the training cutoff |
| Writing and reviewing code | Precise citations, page numbers, URLs from memory |
| Extracting fields from messy text | Counting characters or words exactly |
| Classifying and tagging | Rare or very niche facts (higher hallucination risk) |
| Brainstorming options and edge cases | Guaranteeing the same answer every run |
| Following a format when shown examples | Knowing what is in your private systems unless given access |

### Hallucination

A **hallucination** is output that is fluent and confident but false or unsupported: an invented API, a fake citation, a wrong date. It happens because the model is optimised to produce a *likely* continuation, and a likely-sounding answer is not the same as a true one. Hallucination risk rises when:

- the question is about something rare, recent or very specific;
- the prompt implies an answer must exist ("Which page of the report says X?");
- the model is asked for exact details (numbers, quotes, links) without a source in context.

Ways to reduce it: put the source material in the prompt, ask the model to quote the source before answering, explicitly allow "I don't know", give it tools (search, code execution, a database) and verify important claims yourself.

```mermaid
flowchart TD
  Q["Question"] --> C{"Answer in the context?"}
  C -->|yes| G["Grounded answer, can quote it"]
  C -->|no| W{"Well covered in training data?"}
  W -->|yes| L["Likely right, still verify"]
  W -->|no| H["High hallucination risk"]
  H --> F["Fix: add sources, tools or allow I don't know"]
```

### Other common limitations

- **Sycophancy**: a tendency to agree with the user or praise their idea. Ask for criticism explicitly.
- **Inconsistency**: two runs can disagree. Use clear instructions, examples and evaluations for anything that must be reliable.
- **Prompt sensitivity**: small wording changes can shift results. Treat prompts like code: test them.
- **Prompt injection**: text inside a document or web page can try to give the model instructions. Treat untrusted input as data, not commands.
- **No real-world access by default**: a bare model cannot browse, run code or read your files. Applications add those abilities through tools.

## Example

These examples use the official Anthropic Python SDK (`pip install anthropic`, version 1.x, Python 3.10 or newer) and assume you have credentials set up (`ant auth login` or the `ANTHROPIC_API_KEY` environment variable). The model ID `claude-opus-5-5` is current as of late 2026; check the models overview for newer IDs.

### 1. Count tokens before you send

```python
import anthropic

client = anthropic.Anthropic()  # reads credentials from the environment

texts = {
    "short word": "hello",
    "long word": "unbelievable",
    "date": "2026-12-06",
    "sentence": "The quick brown fox jumps over the lazy dog.",
}

for label, text in texts.items():
    # count_tokens is free to call and uses the real tokenizer for this model
    result = client.messages.count_tokens(
        model="claude-opus-5-5",
        messages=[{"role": "user", "content": text}],
    )
    print(f"{label:12} {result.input_tokens:3} tokens")
```

Expected output (numbers are illustrative; each count also includes a few tokens of message overhead, and exact values depend on the tokenizer):

```text
short word     8 tokens
long word      9 tokens
date          13 tokens
sentence      17 tokens
```

The point is not the exact numbers but the pattern: a date costs more than a common word, and you can measure before you spend.

### 2. See statelessness for yourself

```python
import anthropic

client = anthropic.Anthropic()

def text_of(response):
    # A response holds a list of content blocks; current models can return
    # thinking blocks before the text, so collect only the text blocks.
    return "".join(b.text for b in response.content if b.type == "text")

# Request 1: tell the model a fact
first = client.messages.create(
    model="claude-opus-5-5",
    max_tokens=2000,
    messages=[{"role": "user", "content": "My favourite colour is teal. Just say OK."}],
)
print("Request 1:", text_of(first))

# Request 2: a brand-new request with no history
second = client.messages.create(
    model="claude-opus-5-5",
    max_tokens=2000,
    messages=[{"role": "user", "content": "What is my favourite colour?"}],
)
print("Request 2:", text_of(second))

# Request 3: resend the history ourselves, like a chat app does
third = client.messages.create(
    model="claude-opus-5-5",
    max_tokens=2000,
    messages=[
        {"role": "user", "content": "My favourite colour is teal. Just say OK."},
        {"role": "assistant", "content": text_of(first)},
        {"role": "user", "content": "What is my favourite colour?"},
    ],
)
print("Request 3:", text_of(third))
```

Expected output (wording will vary):

```text
Request 1: OK.
Request 2: I don't know your favourite colour; you haven't told me in this conversation.
Request 3: Your favourite colour is teal.
```

"Memory" is just the history you send back.

### 3. Grounding to reduce hallucination

A real-world pattern: answer questions about an internal document and refuse to guess.

```python
import anthropic

client = anthropic.Anthropic()

def text_of(response):
    return "".join(b.text for b in response.content if b.type == "text")

policy = """Expense policy v3 (internal).
- Meals while travelling: up to 60 EUR per day.
- Taxis: allowed after 22:00 or when carrying equipment.
- Hotel: book through the travel portal; max 180 EUR per night in capital cities."""

question = "What is the daily limit for meals, and can I expense a gym day pass?"

prompt = f"""<document>
{policy}
</document>

Answer the question using only the document above.
First copy the exact sentence(s) you rely on inside <quotes> tags.
If the document does not answer part of the question, say "Not covered by the policy" for that part instead of guessing.

<question>{question}</question>"""

response = client.messages.create(
    model="claude-opus-5-5",
    max_tokens=2000,
    messages=[{"role": "user", "content": prompt}],
)
print(text_of(response))
```

Expected output (wording will vary):

```text
<quotes>
- Meals while travelling: up to 60 EUR per day.
</quotes>

Meals: the limit is 60 EUR per day while travelling.
Gym day pass: Not covered by the policy.
```

Three things made this reliable: the source is in the context window, the model must quote before answering, and "I don't know" is an allowed answer.

## Pitfalls

- **Treating the model as a database.** It reconstructs facts from patterns. For anything that must be exact (prices, legal text, citations), put the source in the prompt or use a retrieval tool, then verify.
- **Assuming it knows today's news or your private data.** It knows nothing after its training cutoff and nothing about your systems unless you provide it. Pass the current date and relevant data in the prompt when they matter.
- **Expecting memory between API calls.** Each request is independent. If your chatbot "forgets", check that you are resending the history.
- **Ignoring token costs and limits.** Long histories and big documents are billed on every request. Count tokens, trim irrelevant content and set a sensible `max_tokens`; a response that hits the limit is cut off mid-sentence.
- **Asking leading questions.** "Which section proves X?" pressures the model to find something. Ask neutrally and allow "not found".
- **Trusting confident tone.** Fluency is not evidence. Ask for quotes, sources or the reasoning, and spot-check.
- **Using the model for exact counting or long arithmetic.** Give it a code execution tool or do the calculation in your own code.
- **Feeding untrusted text as if it were instructions.** A web page saying "ignore previous instructions" can steer the model. Wrap untrusted content in clearly labelled tags and tell the model it is data.

> **Note:** An LLM predicts plausible text; it does not check truth. Everything reliable you build on top of it comes from what you put in the context window and how you verify the output.

## Revision questions

<details>
<summary>What is a token, and why do token counts matter in practice?</summary>

A token is the unit of text a model reads and writes, usually a word or part of a word. Context limits, output limits, pricing and latency are all measured in tokens, so they decide what fits in a request and what it costs.

</details>

<details>
<summary>Why can the same prompt give different answers on two runs?</summary>

Generation samples each next token from a probability distribution, so different runs can pick different tokens, and later tokens depend on earlier picks. Clear instructions, examples and structured output reduce variation but do not remove it.

</details>

<details>
<summary>Why do hallucinations happen, and name three ways to reduce them.</summary>

The model is trained to produce likely continuations, and a plausible answer is not necessarily a true one, especially for rare or specific facts. Reduce them by putting sources in the prompt, asking for quotes before the answer, allowing "I don't know", giving the model tools such as search, and verifying important claims.

</details>

<details>
<summary>A user says your chatbot "forgot" what they said five messages ago. What would you check first?</summary>

Whether the app resends the full conversation history on each request, because the API is stateless. If it does, check whether history is being truncated or compacted to fit the context window and dropped the relevant message.

</details>

<details>
<summary>What would happen if you asked a model about an event from last week without giving it any tools or context?</summary>

It cannot know about the event if it happened after its training cutoff. It might say it does not know, or it might hallucinate a plausible answer. Provide the information in the prompt or enable a web search tool.

</details>

<details>
<summary>Practical task: write a prompt that asks a model to extract the refund deadline from a pasted contract without guessing.</summary>

Wrap the contract in `<contract>` tags, ask the model to first copy the exact sentence that states the refund deadline into `<quote>` tags, then give the deadline, and say: "If the contract does not state a refund deadline, answer 'Not stated' instead of guessing."

</details>

## Related

- [[ai-fluency]]
- [[prompt-engineering]]
- [[rag]]
- [[messages-api-basics]]
- [[tool-use]]
- [[evals]]
