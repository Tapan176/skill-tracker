---
title: "Prompt chaining and long context"
summary: "Splitting work into several focused model calls and passing outputs forward (pipelines, self-correction, map-reduce, routing), plus how to work with long documents: placement, document tags, quoting first, chunking and caching."
parent: prompt-engineering
order: 60
level: intermediate
tags: [prompting]
updated: 2026-12-09
sources:
  - https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices
  - https://platform.claude.com/docs/en/build-with-claude/context-windows
  - https://platform.claude.com/docs/en/build-with-claude/prompt-caching
  - https://platform.claude.com/docs/en/build-with-claude/token-counting
  - https://www.anthropic.com/engineering/building-effective-agents
---

## TL;DR

**Prompt chaining** splits a big task into a sequence of smaller model calls, where each call does one job well and its output becomes the next call's input. Chains are easier to debug, test and control than one giant prompt. For **long context** (big documents), put the material at the top and the question at the end, label documents with tags, ask for relevant quotes before the answer, and fall back to **chunking** (map-reduce) when a document is too big or precision suffers.

## Explained simply

### The problem, before any jargon

Suppose you ask a language model, in one message, to read a contract, find the clauses about late delivery, work out a penalty, check the maths and write a polite email to the supplier. Sometimes the answer is perfect. Sometimes it is wrong, and you cannot tell which part went wrong: did it miss a clause, misread a number, or calculate badly? You get one block of text and no way to look inside.

A second problem appears with big inputs. A 300-page report may not fit into a single request, and even when it does, the model can overlook a detail buried in the middle. Sending the whole thing again for every question is also slow and expensive.

**Prompt chaining** answers the first problem: break the job into several small model calls, each doing one thing, with your code passing results from one to the next. A set of **long-context techniques** answers the second: how to lay out big documents, when to split them, and how to avoid paying for them over and over.

### The picture to keep in your head

Think of a newspaper.

- One person does not research, write, fact-check, edit and lay out a story in one sitting. Each **desk** has one job. In a chain, each desk is one model call, called a **step**.
- Each desk hands a piece of paper to the next. That paper is the step's **intermediate output**. Because it is on paper, you can read it, keep it in a file (**logging**) and see exactly which desk let an error through.
- Between desks sits a clerk who checks the paper is complete before passing it on: "is there a headline, are the quotes attributed?" That is **validation between steps**. A clerk who can also say "this isn't news, stop here" is a **gate**.
- A front desk that reads each incoming letter and sends it to sports, politics or complaints is **routing**: a cheap first call classifies, and your code picks the specialised prompt.
- A **self-correction** loop is writer, then fact-checker with a checklist, then writer again. A separate reviewer with explicit criteria catches more than asking the writer to "check your own work".
- For a 600-page report, the editor splits it among several readers who each summarise their part at the same time, then combines the summaries. Splitting and processing each part the same way is **map**; combining is **reduce**; together, **map-reduce**. Splitting the input itself is **chunking**.
- The size of the desk, how much paper one person can spread out at once, is the **context window**: the total number of **tokens** (word pieces; a common rule of thumb is about three quarters of an English word each) that one request can hold, input and output together.

Where the analogy breaks: the steps are decided by your code in advance, not by the model. If the model chooses its own next step using tools, you have an **agent**, not a chain.

### Step by step: a two-step contract question

The contract has three clauses: delivery within 30 days (3.1); a credit of 2% of the order value per full week of delay, capped at 10% (3.2); and termination with 60 days' notice (7.4). The question: "If delivery is 17 days late on a 5,000 EUR order, what credit do we get?"

1. **Step 1 (find).** Your code sends the contract and the question, asking the model only to copy the relevant clauses word for word inside `<quotes>` tags. This is a simple job, so it can run at low effort.
2. **Check.** Your code confirms the `<quotes>` tags exist and are not empty. If they are missing, it stops with a clear error instead of passing garbage on.
3. **Read the paper.** The intermediate output contains clauses 3.1 and 3.2. Clause 7.4 was correctly left out. You can test this step alone on a hundred contracts.
4. **Step 2 (reason).** Your code sends only the quotes, not the whole contract, and asks for a short calculation with the result in `<answer>` tags.
5. **The calculation.** 17 days is 2 full weeks. 2 × 2% = 4%. 4% of 5,000 = **200 EUR**, below the 10% cap.
6. **Debugging later.** If someday the answer is wrong, you look at step 1's quotes first. If clause 3.2 is missing there, step 1 is broken; if it is present, step 2 is.

The structure matters more than the model: one job per step, a checkable output, and a check before it moves on.

### When to chain and when not to

Every extra step adds a delay, a cost and one more place to fail. Current models also reason through several steps inside a single call. So chain when you need something specific: to inspect or test intermediate results, to validate before continuing, to run independent parts in parallel, or to give different steps different settings (a cheap fast step for classifying, a careful one for writing). For passing data, ask each step for tagged text or strict JSON, and forward only what the next step needs.

### Working with long documents

Even when a document fits, layout changes the quality of answers:

- **Documents first, question last.** Put the long material at the top and your instructions at the bottom.
- **Label each document** with tags and an index (document 1, document 2), so answers can refer to them.
- **Quote first, then answer.** Asking for the relevant passages before the answer focuses the model and leaves an audit trail.
- **Count tokens before sending.** A token-counting endpoint tells you whether to send it all or chunk it. As of late 2026, current Claude models accept up to 1 million tokens and some older ones 200K, but a big window does not guarantee every detail is noticed.
- **Chunk** when it does not fit or details get missed: map-reduce for "summarise everything", or retrieve only the relevant pieces (retrieval-augmented generation) for "answer this question". Split on paragraph or section boundaries, never mid-sentence.
- **Cache** a large document you ask many questions about. With **prompt caching**, an unchanged opening part of the prompt is stored, so later requests do not pay full price to reprocess it.

### How to spot it

- You cannot tell which part of a long one-shot answer went wrong: split it into steps you can read.
- A wrong fact early leads to a confident wrong conclusion later: add validation between steps.
- Costs and latency climbed after you added steps: one call may have done the job.
- Answers about a long document miss things in the middle: move the question to the end, ask for quotes first, or chunk.
- You send the same big document with every question: use prompt caching.
- A summary makes claims you cannot trace: keep chunk indexes all the way through the reduce step.

## Core idea

### Why split a task

A single prompt that must research, analyse, write and format at once spreads the model's attention and gives you one opaque output. A chain gives you:

| Benefit | What it means in practice |
| --- | --- |
| **Focus** | Each prompt has one goal and clear success criteria |
| **Inspectability** | You can log, read and test every intermediate output |
| **Control** | You can validate between steps, branch, retry one step, or ask a human |
| **Flexibility** | Different steps can use different settings (effort, schema, even models) |
| **Parallelism** | Independent steps run at the same time |

Modern models with built-in thinking handle a lot of multi-step reasoning inside one call, so chain when you need one of the benefits above, not by reflex. Anthropic's guidance puts it this way: explicit chaining is most useful when you want to inspect intermediate outputs or enforce a fixed pipeline structure.

### Chaining vs one prompt vs an agent

| Approach | Who decides the steps? | Good for |
| --- | --- | --- |
| **Single prompt** | Nobody; one call | Self-contained tasks |
| **Prompt chain (workflow)** | Your code, fixed in advance | Repeatable pipelines: extract, transform, review |
| **Agent** | The model, at run time, using tools | Open-ended tasks where steps cannot be predicted |

Chains sit in the middle: more reliable and cheaper than agents, more capable than single prompts. See [[agents]] and [[agent-patterns]] for the agentic end.

### Common chain patterns

```mermaid
flowchart LR
  subgraph Sequential
    direction LR
    S1["Extract"] --> S2["Analyse"] --> S3["Write"]
  end
  subgraph SelfCorrection
    direction LR
    D["Draft"] --> R["Review vs criteria"] --> F["Refine"]
  end
  subgraph MapReduce
    direction LR
    C1["Chunk 1"] --> M["Combine"]
    C2["Chunk 2"] --> M
    C3["Chunk 3"] --> M
  end
```

- **Sequential pipeline**: step A's output feeds step B. Example: extract facts from a contract, then check them against policy, then write a summary.
- **Self-correction**: generate a draft, have a separate call review it against explicit criteria, then a third call revise it. Each call has a fresh, focused job, which tends to catch more than "check your own work" in a single prompt.
- **Map-reduce**: split a large input into chunks, process each the same way (map), then combine the results (reduce). The map calls can run in parallel.
- **Routing**: a first, cheap call classifies the input, and code sends it to a specialised prompt for that category.
- **Gate**: a step checks a condition (is this document an invoice?) and the chain stops early if not.

### Passing data between steps

- Ask each step for output in tags (`<facts>...</facts>`) or, better, schema-enforced JSON (see [[structured-output]]), so the next step receives clean input.
- Pass only what the next step needs. Forwarding everything bloats context and invites confusion.
- **Validate between steps**. Errors compound: a wrong fact in step 1 becomes a confident wrong conclusion in step 3. Cheap checks (non-empty, valid JSON, required fields present) between steps stop that.
- Keep the steps' prompts and outputs in logs; when the final result is bad, you can find which step failed.

### Long context: what the window holds

The **context window** is the total tokens a request can contain, input and output together (see [[ai-fundamentals]]). As of late 2026, current Claude models offer up to 1 million tokens, enough for several books, while some older models are limited to 200K. A huge window does not mean you should fill it: every token costs money and time on every request, and models can still miss details in very long inputs.

### Long context techniques

1. **Documents first, question last.** Put long material at the top of the prompt and your instructions and question at the end. Anthropic reports noticeably better answers this way, especially with several documents.
2. **Wrap and label each document.** Use `<documents>`, with `<document index="n">` containing `<source>` and `<document_content>`. You and the model can then refer to "document 2".
3. **Quote first, then answer.** Ask the model to extract the relevant passages into `<quotes>` tags before answering. This focuses attention and gives you an audit trail.
4. **Ask for citations.** Have the answer reference document indexes or quotes so claims can be checked. (Claude's API also has a dedicated citations feature for documents.)
5. **Chunk when needed.** If a document does not fit, or answers miss details, split it into chunks and map-reduce, or retrieve only the relevant chunks (see [[rag]]).
6. **Cache repeated context.** If you ask many questions about the same large document, put it in a stable prefix and use prompt caching so it is not reprocessed at full price each time (see [[streaming-and-caching]]).
7. **Count tokens first.** Use the token-counting endpoint to decide between "send it all" and "chunk it".

```mermaid
flowchart TD
  A["Long input"] --> B["Count tokens"]
  B --> C{"Fits comfortably?"}
  C -->|yes| D["Single call: docs first, quotes, then answer"]
  C -->|no| E{"Need the whole thing?"}
  E -->|summary of everything| F["Map-reduce over chunks"]
  E -->|answer a specific question| G["Retrieve relevant chunks (RAG)"]
  D --> H{"Many questions on same doc?"}
  H -->|yes| I["Prompt caching on the document prefix"]
```

## Example

These use the Anthropic Python SDK 1.x (`pip install anthropic`, Python 3.10+), credentials via `ant auth login` or `ANTHROPIC_API_KEY`, and `claude-opus-5-5` (current as of late 2026). A small helper is shared by all three.

```python
# helpers.py
import anthropic

client = anthropic.Anthropic()
MODEL = "claude-opus-5-5"

def call(prompt: str, system: str | None = None, effort: str = "medium", max_tokens: int = 4000) -> str:
    kwargs = {"system": system} if system else {}
    response = client.messages.create(
        model=MODEL,
        max_tokens=max_tokens,
        output_config={"effort": effort},
        messages=[{"role": "user", "content": prompt}],
        **kwargs,
    )
    if response.stop_reason == "max_tokens":
        raise RuntimeError("Step output was cut off; raise max_tokens")
    return "".join(b.text for b in response.content if b.type == "text")

def between(text: str, tag: str) -> str:
    # Extract the content of <tag>...</tag>; fail loudly if missing
    start, end = f"<{tag}>", f"</{tag}>"
    if start not in text or end not in text:
        raise ValueError(f"Missing <{tag}> in step output")
    return text.split(start, 1)[1].split(end, 1)[0].strip()
```

### 1. A two-step chain: extract quotes, then answer

```python
from helpers import call, between

contract = """3.1 The Supplier shall deliver the Goods within 30 days of the order date.
3.2 Late delivery entitles the Customer to a credit of 2% of the order value per
    full week of delay, capped at 10%.
7.4 Either party may terminate with 60 days' written notice."""

question = "If delivery is 17 days late on a 5,000 EUR order, what credit do we get?"

# Step 1: find the relevant clauses only
step1 = call(f"""<contract>
{contract}
</contract>

Copy, word for word, every clause relevant to this question into <quotes> tags.
Question: {question}""", effort="low")
quotes = between(step1, "quotes")
print("STEP 1 QUOTES:\n", quotes)

# Step 2: reason over the quotes only, not the whole contract
step2 = call(f"""<quotes>
{quotes}
</quotes>

Using only these clauses, answer: {question}
Show the calculation briefly, then give the final amount in <answer> tags.""")
print("\nSTEP 2 ANSWER:", between(step2, "answer"))
```

Expected output (quote formatting may vary):

```text
STEP 1 QUOTES:
 3.1 The Supplier shall deliver the Goods within 30 days of the order date.
3.2 Late delivery entitles the Customer to a credit of 2% of the order value per full week of delay, capped at 10%.

STEP 2 ANSWER: 200 EUR
```

17 days is 2 full weeks, so 2 × 2% = 4% of 5,000 = 200 EUR. Step 1 can be checked on its own: if it ever misses clause 3.2, you know exactly where the chain broke.

### 2. Self-correction: draft, review, refine

```python
from helpers import call, between

brief = "Announce to customers that our mobile app now supports offline mode for viewing (not editing) documents, from version 4.2."

criteria = """1. Under 90 words.
2. States clearly that offline mode is view-only.
3. Mentions the version number 4.2.
4. No exclamation marks.
5. Ends with how to update the app."""

draft = call(f"Write a short customer announcement.\n<brief>{brief}</brief>")

review = call(f"""<draft>
{draft}
</draft>
<criteria>
{criteria}
</criteria>

Check the draft against each criterion. For each, write PASS or FAIL with a
one-line reason, inside <review> tags. Be strict.""", effort="low")

final = call(f"""<draft>
{draft}
</draft>
<review>
{between(review, "review")}
</review>
<criteria>
{criteria}
</criteria>

Rewrite the draft so it passes every criterion. Output only the final text inside <final> tags.""")

print("REVIEW:\n", between(review, "review"))
print("\nFINAL:\n", between(final, "final"))
```

Expected output (wording will vary):

```text
REVIEW:
 1. FAIL - 118 words.
2. FAIL - says "use documents offline" without stating view-only.
3. PASS - mentions 4.2.
4. FAIL - uses "!" twice.
5. PASS - explains how to update.

FINAL:
 From version 4.2, you can view your documents in the mobile app without an internet connection. Offline mode is view-only: editing still needs a connection, and your changes sync as soon as you are back online. To get offline mode, update the app from the App Store or Google Play.
```

Because the review is a separate call with explicit criteria, it catches problems the drafting call glossed over, and you can log the review to see why the final changed.

### 3. Map-reduce over a long document

A real-world case: summarise a long report that you would rather not send in one piece, with chunk summaries generated in parallel.

```python
from concurrent.futures import ThreadPoolExecutor
from helpers import client, MODEL, call, between

report = open("annual_report.txt", encoding="utf-8").read()  # any long text file

# 1. Decide whether to chunk: count tokens with the real tokenizer
tokens = client.messages.count_tokens(
    model=MODEL, messages=[{"role": "user", "content": report}]
).input_tokens
print(f"Report size: {tokens} tokens")

# 2. Split on paragraph boundaries into roughly equal chunks
def chunk_text(text: str, max_chars: int = 40_000) -> list[str]:
    chunks, current = [], ""
    for para in text.split("\n\n"):
        if len(current) + len(para) > max_chars and current:
            chunks.append(current)
            current = ""
        current += para + "\n\n"
    if current.strip():
        chunks.append(current)
    return chunks

chunks = chunk_text(report)
print(f"Split into {len(chunks)} chunks")

# 3. Map: summarise each chunk independently, in parallel
def summarise(indexed_chunk):
    i, chunk = indexed_chunk
    out = call(f"""<chunk index="{i}">
{chunk}
</chunk>

This is part {i} of a longer report. List the key facts, figures and decisions
in this part as short bullets inside <facts> tags. Do not speculate about other parts.""",
               effort="low")
    return i, between(out, "facts")

with ThreadPoolExecutor(max_workers=4) as pool:  # stay within your rate limits
    partials = sorted(pool.map(summarise, enumerate(chunks, start=1)))

# 4. Reduce: combine the partial summaries into one executive summary
combined = "\n".join(f'<part index="{i}">\n{facts}\n</part>' for i, facts in partials)
final = call(f"""<parts>
{combined}
</parts>

Write an executive summary of the whole report from these part summaries:
5 bullets, most important first, each with the part index in brackets, e.g. [2].
Put it inside <summary> tags.""")
print(between(final, "summary"))
```

Expected output (sizes and content depend on the file):

```text
Report size: 61840 tokens
Split into 6 chunks
- Revenue grew 12% to 48.2M EUR, driven by the enterprise segment [2]
- Operating margin fell from 14% to 11% due to hiring in R&D [3]
- Two new data centres opened in Frankfurt and Dublin [4]
- Board approved a 5M EUR share buyback for 2027 [6]
- Key risk: dependence on two customers for 31% of revenue [5]
```

A 60K-token report would fit in one request on current models, so chunking here is a choice: smaller focused calls, parallel speed, part-level citations and the ability to rerun one chunk. For documents beyond the context window, chunking (or retrieval) is the only option.

## Pitfalls

- **Chaining what one call could do.** Every extra step adds latency, cost and a place to fail. Chain when you need inspection, validation, parallelism or different settings per step.
- **No validation between steps.** A missing tag or wrong fact early on silently poisons later steps. Check each output (tags present, JSON valid, required fields filled) before passing it on.
- **Forwarding everything.** Passing the full previous output plus the original input to every step bloats context. Pass only what the next step needs.
- **Question at the top of a long prompt.** With long documents, put the documents first and the question last.
- **Assuming a big window means perfect recall.** Even when everything fits, details in the middle of very long input can be missed. Ask for quotes first, or chunk and retrieve.
- **Chunks that cut ideas in half.** Splitting mid-sentence or mid-table loses meaning. Split on paragraph or section boundaries, and consider a small overlap between chunks.
- **Losing provenance in map-reduce.** If chunk summaries do not carry their index or source, you cannot trace a claim back. Keep indexes through the reduce step.
- **Parallel calls without limits.** Firing hundreds of requests at once hits rate limits. Use a bounded worker pool, and the Message Batches API for large offline jobs.

> **Note:** Each step in a chain should have one job, a checkable output, and a validation before its output moves on.

## Revision questions

<details>
<summary>What is prompt chaining and what are its main benefits?</summary>

Splitting a task into several model calls where each output feeds the next. Benefits: each prompt is focused, intermediate outputs can be inspected and validated, steps can use different settings, failures are easier to locate, and independent steps can run in parallel.

</details>

<details>
<summary>How does the self-correction pattern work, and why use separate calls?</summary>

One call drafts, a second reviews the draft against explicit criteria, and a third revises using the review. Separate calls give each step a single focused job and produce a reviewable log, which tends to catch more problems than asking one call to check its own work.

</details>

<details>
<summary>Name four techniques for prompting with long documents.</summary>

Put documents at the top and the question at the end; wrap each document in tags with source metadata; ask for relevant quotes before the answer; and chunk (map-reduce) or retrieve when the input is too large or precision suffers. Also cache the document prefix when asking many questions about it.

</details>

<details>
<summary>What would happen if step 1 of a three-step chain returned an empty result and you did not validate it?</summary>

Steps 2 and 3 would work from nothing and might invent content to fill the gap, producing a confident but baseless final output. Validate each step's output and stop or retry when it is empty or malformed.

</details>

<details>
<summary>When would you choose map-reduce over sending the whole document in one call?</summary>

When the document exceeds the context window, when you need parallel speed, when you want results traceable to specific parts, or when single-call answers miss details. If it fits comfortably and quality is good, one call is simpler.

</details>

<details>
<summary>Practical task: design a chain that turns a raw meeting transcript into a follow-up email.</summary>

Step 1 extracts decisions, action items (owner, task, date) and open questions as JSON with a schema. Code validates that every action item has an owner or is marked "unassigned". Step 2 writes the email from the JSON only, with a set format. Optionally step 3 reviews the email against criteria (all action items present, under 200 words) and step 4 revises.

</details>

## Related

- [[prompt-engineering]]
- [[structured-output]]
- [[chain-of-thought]]
- [[rag]]
- [[agent-patterns]]
- [[streaming-and-caching]]
