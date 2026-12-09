---
title: "Streaming, prompt caching and batching"
summary: "Three levers for speed and cost: stream tokens as they are generated, cache the repeated prefix of your prompts so it is cheap and fast to reread, and send non-urgent work through the Message Batches API at half price."
parent: claude-api
order: 20
level: intermediate
tags: [api]
updated: 2026-12-09
sources:
  - https://academy.claude.com/courses/building-with-the-claude-api
  - https://platform.claude.com/docs/en/build-with-claude/streaming
  - https://platform.claude.com/docs/en/build-with-claude/prompt-caching
  - https://platform.claude.com/docs/en/build-with-claude/batch-processing
  - https://platform.claude.com/docs/en/about-claude/pricing
---

## TL;DR

**Streaming** sends Claude's reply to you token by token as server-sent events, so users see text immediately and long generations don't hit HTTP timeouts. **Prompt caching** stores the processed form of a prompt prefix you mark with `cache_control`; later requests that start with exactly the same bytes reuse it, costing a fraction of normal input price and starting faster. The **Message Batches API** runs up to 100,000 requests asynchronously at 50% of the normal price, finishing within 24 hours (usually under an hour). Stream for anything interactive, cache anything you resend, batch anything nobody is waiting for.

## Explained simply

### The problem, before any jargon

Calling a language model through an API has three everyday annoyances.

- **Waiting.** By default your program gets nothing until the whole answer is finished. For a long answer that can be many seconds of blank screen, and a very long one can make the connection time out.
- **Paying again for the same text.** Many apps send the same big chunk on every call: a long set of instructions, a 100-page manual, or a chat history that only grows. The model reprocesses all of it each time, and you pay full price each time.
- **Paying full price for work nobody is waiting for.** Classifying 50,000 old support tickets overnight does not need an instant answer, yet a normal request is priced as if it did.

This topic covers one fix for each: **streaming**, **prompt caching** and **batching**. They can be combined.

### The picture to keep in your head

Think of three services at a print shop.

- **Streaming** is a friend reading you a letter aloud as they write it, instead of handing it over when finished. Same letter, same cost, but you start reading at once. Technically, the API keeps the connection open and pushes small messages called **server-sent events (SSE)**, each carrying a few new words (**tokens**, the small chunks of text a model reads and writes). The number users feel is **time to first token (TTFT)**: how long until the first words appear.
- **Caching** is a librarian who has just read a thick manual for you. If your next question comes with exactly the same manual, they skip re-reading and charge a small lookup fee. Change even one word on page 1 and they must read it all again. If nobody asks about it for five minutes, they forget it. In the API, you mark the end of the repeated part of your request with a **cache breakpoint** (`cache_control`). Everything from the start of the request up to that marker is the **prefix**. Saving it the first time is a **cache write**; reusing it later is a **cache read** (or a hit). The five minutes is the **TTL** (time to live), reset by every read.
- **Batching** is the overnight laundry: drop off a big bag with a name tag on every item, pay half price, collect it later. Items come back in whatever order they were finished, so you find yours by the tag. In the API the tag is a **`custom_id`** you choose for each request.

### Step by step: three questions about one handbook

This follows the caching example on this page: an 18,240-token employee handbook in the system prompt, with a breakpoint right after it, and three different questions.

Prices below use the page's figures as of December 2026: a write costs 1.25x the normal input price (5-minute TTL), and a read costs about a tenth (0.1x is assumed here; the exact fraction depends on the model). The short questions themselves are ignored since they are only a dozen tokens each.

| Call | Question | What the usage shows | Handbook cost, in "full-price tokens" |
| --- | --- | --- | --- |
| 1 | vacation days | `write=18240 read=0` | 18,240 x 1.25 = 22,800 |
| 2 | remote work | `write=0 read=18240` | 18,240 x 0.1 = 1,824 |
| 3 | expense reports | `write=0 read=18240` | 18,240 x 0.1 = 1,824 |
| Total | | | 26,448 |

Without caching, the three calls would cost 3 x 18,240 = 54,720 full-price tokens. With caching, 26,448: about 48% of the uncached cost, and calls 2 and 3 also start answering faster. With ten questions instead of three the total drops to about 21.5% of the uncached cost. The first call is slightly *more* expensive; caching pays off from the second call on.

Now the failure case. Suppose the system prompt starts with "Today is 2026-12-09 14:03:17". The clock changes every second, so the prefix is never byte-for-byte the same, and every call is a fresh write. The usage would show `read=0` on every call, with no error. That is why the golden rule is: **stable content first, changing content last**, and check the `cache_read_input_tokens` number in the response.

### How the prefix is built

The API reads a request in a fixed order: **tools, then the system prompt, then the messages**. A change anywhere invalidates the cache for everything after that point. So tool definitions and fixed instructions go first, big documents next, and the current question, user name or timestamp go after the last breakpoint. A few other rules: prefixes below a minimum size (512 tokens on the newest models, up to 4,096 on some older ones) are silently not cached; each model has its own cache; and you can set up to 4 breakpoints, or use **automatic caching**, which places one for you and moves it forward as a conversation grows.

### What streaming does and does not change

Streaming improves how fast the first words appear and protects long answers from timeouts. It does not make the full answer finish sooner or cost less. The SDK helper gives you `text_stream` for the words as they arrive, and `get_final_message()` for the complete reply, identical to a non-streamed one. If the model is using tools, the tool arguments arrive as partial JSON pieces, so wait until that block is complete before parsing them.

### What batching trades away

The **Message Batches API** charges 50% of normal prices on all tokens. In exchange you give up speed: most batches finish within an hour, but the limit is 24 hours, after which unfinished requests expire. One batch holds up to 100,000 requests or 256 MB, and results are kept for 29 days. Each result is marked `succeeded`, `errored`, `canceled` or `expired`. Batches can use caching too, and the two discounts stack.

### How you will use this

- Any chat interface or live assistant: stream, so users see words immediately.
- Many questions about the same long document, or an agent whose history keeps growing: cache the stable prefix and keep history append-only.
- A cache that never hits: look for timestamps, random IDs or reordered JSON in the prefix, or a prefix that is too short.
- Users who come back after 20 minutes: consider the 1-hour TTL (its write costs 2x instead of 1.25x).
- Nightly classification, bulk descriptions, running an eval set: batch it, and match results by `custom_id`, never by position.
- A very long single answer with a high `max_tokens`: streaming is required by the SDKs.

## Core idea

### Part 1: Streaming

Without streaming, your program waits until the entire reply is finished, then receives it in one JSON body. For a 2,000-word answer that can be many seconds of blank screen, and for very long outputs the HTTP connection may time out.

With **streaming** (`stream: true`, or the SDK's `messages.stream()` helper), the API keeps the connection open and sends **server-sent events (SSE)**: small text messages pushed from server to client as things happen. The important number for user experience becomes **time to first token (TTFT)**: how long until the first words arrive.

The event sequence for one reply:

| Event | Meaning |
| --- | --- |
| `message_start` | A new message begins; includes the `id`, `model` and starting `usage`. |
| `content_block_start` | A new block (text, thinking, tool_use) begins at an `index`. |
| `content_block_delta` | A piece of that block: `text_delta`, `thinking_delta`, or `input_json_delta` for tool arguments. |
| `content_block_stop` | That block is complete. |
| `message_delta` | Top-level changes: the final `stop_reason` and output token `usage`. |
| `message_stop` | The message is complete. |
| `ping` / `error` | Keep-alive, or an error (for example `overloaded_error`) mid-stream. |

```mermaid
sequenceDiagram
  participant App
  participant API as Claude API
  App->>API: POST /v1/messages (stream: true)
  API-->>App: message_start
  API-->>App: content_block_start (text)
  API-->>App: content_block_delta "Once"
  API-->>App: content_block_delta " upon a time"
  API-->>App: content_block_stop
  API-->>App: message_delta (stop_reason, usage)
  API-->>App: message_stop
```

The SDK helpers hide the bookkeeping: `stream.text_stream` yields only text pieces, and `stream.get_final_message()` returns the same complete message object a non-streaming call would. Use streaming whenever outputs can be long or `max_tokens` is high; the SDKs require it for very large `max_tokens` values.

Two details:

- On current models thinking happens before the text. With the default `display: "omitted"`, the thinking block streams with empty text, which looks like a pause before output. Set `thinking: {"type": "adaptive", "display": "summarized"}` if you want to show progress.
- Tool arguments stream as partial JSON (`input_json_delta`). Only parse them once the block is complete, or validate carefully if you parse early.

### Part 2: Prompt caching

#### The problem

Many apps resend the same large prefix on every call: a long system prompt, tool definitions, a 100-page manual, or a growing chat history. Normally the model reprocesses all of it each time, and you pay full input price each time.

#### How caching works

**Prompt caching** lets the API save the processed state of a prompt **prefix** (everything from the start of the request up to a point you mark). A later request whose beginning is byte-for-byte identical up to that point reads the saved state instead of reprocessing it.

Key terms:

- **Cache breakpoint**: a `cache_control: {"type": "ephemeral"}` marker on a content block. Everything up to and including that block is the cached prefix. Up to 4 breakpoints per request.
- **Automatic caching**: put `cache_control` at the top level of the request and the API places the breakpoint on the last cacheable block for you, moving it forward as a conversation grows. Simplest option.
- **Cache write**: the first request stores the prefix. It costs a bit more than normal input (1.25x base input price for the default 5-minute lifetime, 2x for the 1-hour option, at the time of writing).
- **Cache read (hit)**: later requests read it at a small fraction of the base input price (around a tenth or less, depending on model) and with lower latency.
- **TTL (time to live)**: how long an entry survives without use. Default 5 minutes; `"ttl": "1h"` for one hour. Every read refreshes the timer, so steady traffic keeps a 5-minute cache warm indefinitely.

The prefix order is fixed: **tools, then system, then messages**. A change anywhere in the prefix invalidates the cache for everything after the change.

```mermaid
flowchart LR
  T["tools"] --> S["system prompt"] --> D["big document"] --> BP["cache breakpoint"] --> Q["new question"]
  BP -.->|"cached prefix: cheap on reuse"| T
  Q -.->|"not cached: full price"| Q2["changes every call"]
```

#### Design rules

1. **Stable content first, volatile content last.** Put the frozen system prompt, tools and documents at the start; put timestamps, user IDs and the current question after the last breakpoint.
2. **Byte-for-byte identical.** A `datetime.now()` in the system prompt, a dictionary serialized in random key order, or tools listed in a different order each time silently kills every hit.
3. **Minimum size.** Prefixes shorter than a model-dependent minimum (512 tokens on the newest models, up to 4,096 on some older ones) are not cached, with no error.
4. **Caches are per model and per organization.** Switching models mid-conversation means a fresh cache.
5. **Verify.** Read `usage.cache_creation_input_tokens` (written) and `usage.cache_read_input_tokens` (hit). If reads stay at zero across repeated calls, something in your prefix is changing.

| | No cache | 1st call with cache | Later calls (hit) |
| --- | --- | --- | --- |
| Input price for prefix | 1x | about 1.25x (write) | small fraction (read) |
| Latency for prefix | full | full | much lower |

With the 5-minute TTL, caching pays off from the second request.

### Part 3: Message Batches

Some work has no human waiting: nightly classification of 50,000 support tickets, generating product descriptions, running an eval set. The **Message Batches API** takes a list of ordinary Messages requests, each tagged with your own `custom_id`, and processes them asynchronously.

- 50% of standard prices on all tokens.
- Up to 100,000 requests or 256 MB per batch.
- Most batches end within an hour; the hard limit is 24 hours, after which unfinished requests expire.
- Results are kept for 29 days.
- Each result is `succeeded`, `errored`, `canceled` or `expired`.
- Results arrive in **any order**: always match by `custom_id`.
- Batches can use caching too (put the shared prefix first), and the discounts stack.
- Not for streaming or anything interactive.

```mermaid
stateDiagram-v2
  [*] --> in_progress: create batch
  in_progress --> canceling: cancel
  in_progress --> ended: all requests done or 24h passed
  canceling --> ended
  ended --> [*]: download results by custom_id
```

### Choosing

| Situation | Use |
| --- | --- |
| Chat UI, live assistant | Streaming (+ caching) |
| Same long document, many questions | Caching |
| Agent loop with growing history | Caching (+ streaming) |
| 10,000 offline items, no deadline today | Batches (+ caching) |
| Very long single output | Streaming (required for large `max_tokens`) |

## Example

Install and sign in first: `pip install anthropic` then `ant auth login` (or set `ANTHROPIC_API_KEY`).

### 1. Stream a story to the terminal

```python
import anthropic

client = anthropic.Anthropic()

with client.messages.stream(
    model="claude-opus-5-5",
    max_tokens=64000,                      # streaming makes large caps safe
    messages=[{"role": "user", "content": "Write a 100-word story about a lighthouse cat."}],
) as stream:
    for text in stream.text_stream:        # yields text pieces as they arrive
        print(text, end="", flush=True)
    final = stream.get_final_message()     # full message, same as non-streaming

print("\n\nstop_reason:", final.stop_reason, "| output tokens:", final.usage.output_tokens)
```

Example output (appears word by word):

```text
Every night, Miso padded up the spiral stairs of the old lighthouse...

stop_reason: end_turn | output tokens: 412
```

### 2. Cache a large document and ask several questions

```python
import anthropic

client = anthropic.Anthropic()
manual = open("employee_handbook.txt").read()   # any long text, several thousand tokens

def ask(question: str):
    r = client.messages.create(
        model="claude-opus-5-5",
        max_tokens=2000,
        system=[
            {"type": "text", "text": "Answer only from the handbook. Quote the section."},
            {   # breakpoint: everything up to here is cached
                "type": "text",
                "text": manual,
                "cache_control": {"type": "ephemeral"},
            },
        ],
        messages=[{"role": "user", "content": question}],  # varies, after the breakpoint
    )
    u = r.usage
    print(f"write={u.cache_creation_input_tokens} read={u.cache_read_input_tokens} uncached={u.input_tokens}")

ask("How many vacation days do new hires get?")
ask("What is the policy on remote work?")
ask("Who approves expense reports?")
```

Example output:

```text
write=18240 read=0 uncached=14
write=0 read=18240 uncached=12
write=0 read=18240 uncached=11
```

The first call writes the cache; the next two read 18,240 tokens from it and pay full price only for the short question.

### 3. Batch-classify reviews overnight

```python
import time
import anthropic
from anthropic.types.message_create_params import MessageCreateParamsNonStreaming
from anthropic.types.messages.batch_create_params import Request

client = anthropic.Anthropic()

reviews = {
    "r1": "Arrived broken and support never replied.",
    "r2": "Exactly as described, fast shipping!",
    "r3": "It works, but the manual is confusing.",
}

batch = client.messages.batches.create(
    requests=[
        Request(
            custom_id=rid,  # your own key for matching results later
            params=MessageCreateParamsNonStreaming(
                model="claude-haiku-5-5",           # cheap, fast model for a simple task
                max_tokens=500,
                system="Classify the review as positive, negative or mixed. Reply with one word.",
                messages=[{"role": "user", "content": text}],
            ),
        )
        for rid, text in reviews.items()
    ]
)
print("batch id:", batch.id)

while client.messages.batches.retrieve(batch.id).processing_status != "ended":
    time.sleep(30)                                  # poll politely

for result in client.messages.batches.results(batch.id):   # any order!
    if result.result.type == "succeeded":
        msg = result.result.message
        label = "".join(b.text for b in msg.content if b.type == "text").strip()
        print(result.custom_id, "->", label)
    else:
        print(result.custom_id, "->", result.result.type)   # errored / expired / canceled
```

Example output:

```text
batch id: msgbatch_01...
r2 -> positive
r1 -> negative
r3 -> mixed
```

Note the order: results are keyed by `custom_id`, not by position.

### Streaming without the SDK (raw events)

```bash
curl -N https://api.anthropic.com/v1/messages \
  -H "content-type: application/json" \
  -H "x-api-key: $ANTHROPIC_API_KEY" \
  -H "anthropic-version: 2026-10-21" \
  -d '{"model":"claude-opus-5-5","max_tokens":1000,"stream":true,
       "messages":[{"role":"user","content":"Count to five"}]}'
```

Expected output: lines such as `event: content_block_delta` followed by `data: {...}` JSON, ending with `event: message_stop`.

## Pitfalls

- **Putting volatile data before the breakpoint.** A timestamp, request ID or per-user greeting in the system prompt makes every prefix unique. Move it into the latest user message.
- **Assuming caching worked.** It fails silently (too short, prefix changed, expired). Always check `cache_read_input_tokens` in logs.
- **Editing earlier conversation turns.** Rewriting or deleting old messages invalidates everything after the change. Keep history append-only; summarise only deliberately.
- **Matching batch results by position.** They come back in any order. Use `custom_id`.
- **Using batches for anything interactive.** A batch may take up to 24 hours. It is for offline work.
- **Parsing partial tool JSON mid-stream as if complete.** Wait for `content_block_stop`, or use the SDK's final message.
- **Not handling mid-stream errors.** A stream can fail after it started (for example `overloaded_error`). Catch exceptions around the loop and decide whether to retry the whole request.

> **Note:** Caching is a byte-exact prefix match in the order tools, system, messages. Stable things first, changing things last, and verify with `cache_read_input_tokens`.

## Revision questions

<details>
<summary>What does streaming improve, and what does it not change?</summary>

It improves time to first token and avoids timeouts on long outputs. It does not change the total generation time, the content of the answer or the token cost.

</details>

<details>
<summary>In what order does the API build the cached prefix, and why does that matter?</summary>

Tools, then system, then messages. A change in an earlier part (for example the tool list) invalidates the cache for everything after it, so the most stable content must come first.

</details>

<details>
<summary>Your cache hit rate is zero even though every request uses the same system prompt. Give two likely causes.</summary>

Something in the prefix changes each call (a timestamp, random ID, unsorted JSON, tools in varying order), or the prefix is below the model's minimum cacheable size. A gap longer than the TTL between requests is a third possibility.

</details>

<details>
<summary>What would happen if you resubmit the same batch request with `custom_id`s that are not unique?</summary>

You could not reliably tell which result belongs to which input, because results arrive in any order and the ID is your only key. Always make `custom_id`s unique within a batch (the API expects that).

</details>

<details>
<summary>When is the 1-hour cache TTL worth its higher write price?</summary>

When requests sharing a prefix arrive between 5 and 60 minutes apart, for example a user who replies after 20 minutes. For steady traffic under 5 minutes apart, the default TTL stays warm on its own and is cheaper.

</details>

<details>
<summary>Name the SSE event that carries the final `stop_reason`.</summary>

`message_delta`. It is followed by `message_stop`.

</details>

<details>
<summary>Practical: modify example 2 to use automatic caching instead of an explicit breakpoint.</summary>

Remove `cache_control` from the system block and pass `cache_control={"type": "ephemeral"}` as a top-level argument to `messages.create`. Then confirm `cache_read_input_tokens` is non-zero on the second call.

</details>

## Related

- [[claude-api]]
- [[messages-api-basics]]
- [[tool-use]]
- [[evals]]
- [[agents]]
