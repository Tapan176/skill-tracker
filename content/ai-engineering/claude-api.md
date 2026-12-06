---
title: "Building with the Claude API"
summary: "How a program talks to Claude: the Messages API, models and their IDs, authentication, tokens and context windows, thinking and effort, images and PDFs, and the features that control cost and speed."
parent: null
order: 30
level: intermediate
tags: [api]
updated: 2026-12-06
sources:
  - https://academy.claude.com/courses/building-with-the-claude-api
  - https://academy.claude.com/courses/claude-platform-101
  - https://platform.claude.com/docs/en/build-with-claude/overview
  - https://platform.claude.com/docs/en/api/messages/create
  - https://platform.claude.com/docs/en/about-claude/models/overview
  - https://platform.claude.com/docs/en/build-with-claude/adaptive-thinking
  - https://platform.claude.com/docs/en/build-with-claude/effort
  - https://platform.claude.com/docs/en/build-with-claude/vision
  - https://platform.claude.com/docs/en/build-with-claude/pdf-support
  - https://platform.claude.com/docs/en/api/errors
  - https://platform.claude.com/docs/en/api/versioning
---

## TL;DR

The Claude API lets your own code send text, images and documents to a Claude model and get a reply back. Almost everything goes through one HTTP endpoint, `POST /v1/messages`: you send a model ID, a token limit and a list of messages, and you get back a list of content blocks plus a `stop_reason` and token counts. The rest of the platform (streaming, caching, batches, tool use, files) is a set of options on, or helpers around, that one call. Learn the request and response shapes well and everything else is a variation.

## Core idea

### What "the API" actually is

A **large language model (LLM)** is a program that reads text and predicts more text. **Claude** is Anthropic's family of LLMs. The **Claude API** is a web service where your program sends a request over HTTPS and Claude's answer comes back as JSON. You do not download the model; you rent it per request.

You can call it in two ways:

- **Raw HTTP**: any language that can send an HTTPS `POST` with JSON (for example `curl`).
- **An official SDK** (software development kit): a library that wraps the HTTP calls with typed objects, retries and helpers. Anthropic maintains SDKs for Python (`anthropic`), TypeScript (`@anthropic-ai/sdk`), Java, Go, Ruby, C# and PHP. Use the SDK unless you have a reason not to.

### The one endpoint that matters

| Endpoint | What it does |
| --- | --- |
| `POST /v1/messages` | Send a conversation, get Claude's next reply. The core of everything. |
| `POST /v1/messages/count_tokens` | Count how many tokens a request would use, without running it. |
| `POST /v1/messages/batches` | Submit many message requests to run asynchronously at a discount. |
| `POST /v1/files` | Upload a file once and refer to it by ID in later requests. |
| `GET /v1/models` | List models and their limits and capabilities. |

**Tool use**, **structured outputs**, **thinking**, **prompt caching** and **streaming** are not separate APIs. They are fields you add to the `/v1/messages` request. That is the key mental model for this whole roadmap.

```mermaid
flowchart LR
  App["Your app"] -->|"POST /v1/messages"| API["Claude API"]
  API --> Model["Claude model"]
  Model --> API
  API -->|"JSON: content, stop_reason, usage"| App
  App -.->|"optional fields"| Opts["tools, system, thinking, cache_control, stream"]
```

### Anatomy of a request

| Field | Required | Meaning |
| --- | --- | --- |
| `model` | yes | Which Claude model to use, by **model ID** such as `claude-opus-5-5`. |
| `max_tokens` | yes | Hard ceiling on how many tokens Claude may generate in this reply. |
| `messages` | yes | The conversation so far: a list of `{role, content}` objects alternating `user` and `assistant`. |
| `system` | no | The **system prompt**: instructions about role, rules and context that apply to the whole conversation. |
| `tools` | no | Functions Claude may ask you to run (see [[tool-use]]). |
| `thinking`, `output_config` | no | Control reasoning and effort (below). |
| `stream` | no | Send the reply in pieces as it is generated (see [[streaming-and-caching]]). |

### Anatomy of a response

The reply is a **message object**. The parts you will read every time:

- `content`: a list of **content blocks**. Each block has a `type`: `text` for normal prose, `thinking` for reasoning, `tool_use` when Claude wants a tool run. Never assume `content[0]` is text; loop and check `type`.
- `stop_reason`: why generation stopped. `end_turn` (finished normally), `max_tokens` (hit your limit, so the answer is cut off), `stop_sequence`, `tool_use` (waiting for you to run a tool), `pause_turn` (a long server-side tool turn paused; send it back to continue) or `refusal` (declined for safety reasons).
- `usage`: token counts. `input_tokens`, `output_tokens`, plus `cache_creation_input_tokens` and `cache_read_input_tokens` when caching is involved. This is what you are billed on.

### Tokens and the context window

A **token** is the unit the model reads and writes: roughly a word piece. Common English words are often one token; long or rare words split into several. Billing, speed and limits are all counted in tokens, not characters.

The **context window** is the maximum number of tokens the model can consider in one request: system prompt + all messages + tool definitions + the reply. Current Claude models have a 1M-token context window and can write up to 128K output tokens in one response (large outputs require streaming in the SDKs). Do not hardcode these; the Models API (`client.models.retrieve(...)`) returns `max_input_tokens` and `max_tokens` for each model.

Two facts shape cost:

1. **Output tokens cost several times more than input tokens** (on current models, five times). Long answers are expensive; long prompts are comparatively cheap, and cheaper still when cached.
2. **The API is stateless.** It remembers nothing between calls. To continue a chat, you resend the whole history every time, so input tokens grow with each turn. Prompt caching (see [[streaming-and-caching]]) is the main fix.

### Models and how to choose

Anthropic ships families named by size and capability. As of December 2026 the current generation includes:

| Model | ID | Good for |
| --- | --- | --- |
| Claude Fable 5.2 | `claude-fable-5-2` | The most capable widely released model; hardest reasoning and very long agentic tasks. Priced above Opus. |
| Claude Opus 5.5 | `claude-opus-5-5` | The default choice for most serious work: coding, agents, analysis. |
| Claude Sonnet 5.5 | `claude-sonnet-5-5` | Strong and faster/cheaper; everyday coding and high-volume enterprise tasks. |
| Claude Haiku 5.5 | `claude-haiku-5-5` | Smallest and fastest; classification, extraction, sub-tasks, real-time UIs. |

Use the exact ID strings; do not append dates or guess. Model lineups change several times a year, so check the models overview page before starting a project. A good starting rule: build and evaluate with the strongest model you can afford, then try cheaper models on your eval set (see [[evals]]) and switch only where quality holds.

### Thinking and effort

Modern Claude models can **think** before answering: they generate internal reasoning tokens, then the final answer. Current models use **adaptive thinking** (`thinking: {"type": "adaptive"}`), where the model decides how much to think. On Claude Opus 5.5, thinking is always on; you control depth with **effort**, set as `output_config: {"effort": "low" | "medium" | "high" | "xhigh" | "max"}`. Lower effort means fewer tokens, lower latency and lower cost; higher effort means more careful work. On Opus 5.5 the default is `medium`, so set it explicitly when you care.

By default, current models return thinking blocks with empty text (`display: "omitted"`): the reasoning happens and is billed, but you do not see it. Set `thinking: {"type": "adaptive", "display": "summarized"}` to get a readable summary.

The older `budget_tokens` setting (a fixed thinking budget) and sampling knobs like `temperature` and `top_p` are rejected by current models; see [[messages-api-basics]].

### Multimodal input

A message's `content` can be a plain string or a list of blocks, which lets you mix types:

- `image` blocks: JPEG, PNG, GIF or WebP, sent as base64 data or a URL.
- `document` blocks: PDFs (Claude reads both the text and the page images) or plain text. Add `citations: {"enabled": true}` to get answers that quote exact passages (useful for [[rag]]).

### Getting access

You need a Claude Console account (separate from a claude.ai chat subscription). For local development, the easiest path is `ant auth login` with the `ant` CLI, which signs you in through the browser and stores a profile the SDKs read automatically. The alternative is to create an API key in the Console and export it as `ANTHROPIC_API_KEY`. Never put a key in source code or a front-end app.

If your company runs on AWS, Google Cloud or Azure, you can also reach Claude through those clouds; see [[cloud-providers]].

### API versions

Breaking changes ship as dated **API versions** sent in the `anthropic-version` header. The current version is `2026-10-21`; the Python SDK sends it by default from release 2.0.0 (TypeScript from 1.0.0). With the SDK you rarely think about this. With raw HTTP you must send the header yourself.

### Errors and limits

| HTTP status | Meaning | What to do |
| --- | --- | --- |
| 400 | Invalid request (bad field, unsupported parameter for that model) | Fix the request; retrying won't help. |
| 401 / 403 | Bad credentials or no permission | Check your key or login. |
| 429 | **Rate limit**: too many requests or tokens per minute | Back off and retry (the SDK does this). |
| 500 / 529 | Server error or overloaded | Retry with backoff. |

The SDKs retry retryable errors twice by default with exponential backoff, and expose typed exceptions (`anthropic.RateLimitError`, `anthropic.BadRequestError`...). Catch specific classes, not error message strings.

## Explained simply

Picture a brilliant consultant who works by post and has no memory.

- You write a letter (the **request**). At the top you name which consultant you want (the **model**) and how many words they may write back (`max_tokens`).
- On a separate cover sheet you describe their role and the house rules (the **system prompt**).
- Because they remember nothing, every letter must include a copy of the whole correspondence so far (the **messages** list).
- Their reply (the **response**) comes back in labelled sections: some prose, maybe a note saying "please look this up in your files and write back" (a **tool_use** block), and a stamp explaining why they stopped (the **stop_reason**).
- The bill is per word read and per word written, and writing costs more than reading (**tokens**).

Everything else in this roadmap is a refinement of this postal service: getting the reply line by line as it's written (streaming), not paying full price to resend the same thick folder each time (caching), sending a big stack of letters overnight for half price (batches), and letting the consultant ask you to run errands (tool use).

## Example

All examples use Python and the official SDK. Setup once:

```bash
pip install anthropic            # official Python SDK
ant auth login                   # browser sign-in; or: export ANTHROPIC_API_KEY=...
```

### 1. Simplest possible call

```python
import anthropic

client = anthropic.Anthropic()  # finds credentials from env or `ant auth login`

response = client.messages.create(
    model="claude-opus-5-5",
    max_tokens=1000,
    messages=[{"role": "user", "content": "In one sentence, what is a token in an LLM?"}],
)

# content is a list of blocks; thinking blocks may come first, so filter by type
for block in response.content:
    if block.type == "text":
        print(block.text)

print(response.stop_reason, response.usage.input_tokens, response.usage.output_tokens)
```

Example output (wording and counts will vary):

```text
A token is a small chunk of text, often a word or part of a word, that the model reads and writes as its basic unit.
end_turn 21 64
```

`output_tokens` includes any thinking tokens, which is why it can be larger than the visible sentence suggests.

### 2. A system prompt, effort, and an image

```python
import base64
import anthropic

client = anthropic.Anthropic()

# Any JPEG of a painting saved next to the script, e.g. a photo of the Mona Lisa
with open("painting.jpg", "rb") as f:
    image_b64 = base64.standard_b64encode(f.read()).decode("utf-8")

response = client.messages.create(
    model="claude-opus-5-5",
    max_tokens=2000,
    system="You are a concise museum guide. Answer in at most three sentences.",
    output_config={"effort": "low"},  # simple task: think less, answer faster
    messages=[{
        "role": "user",
        "content": [
            {   # image block first, then the question about it
                "type": "image",
                "source": {"type": "base64", "media_type": "image/jpeg", "data": image_b64},
            },
            {"type": "text", "text": "What is this painting and why is it famous?"},
        ],
    }],
)

print("".join(b.text for b in response.content if b.type == "text"))
```

Example output:

```text
This is the Mona Lisa, painted by Leonardo da Vinci in the early 1500s. It is famous for the subject's ambiguous smile, Leonardo's soft sfumato shading, and its 1911 theft from the Louvre, which made it a global celebrity.
```

### 3. Production-style wrapper: errors, truncation and cost logging

```python
import anthropic

client = anthropic.Anthropic(max_retries=3, timeout=60.0)  # retry 429/5xx up to 3 times

def ask(question: str) -> str:
    try:
        response = client.messages.create(
            model="claude-opus-5-5",
            max_tokens=4000,
            messages=[{"role": "user", "content": question}],
        )
    except anthropic.RateLimitError:
        return "Busy right now, please try again shortly."
    except anthropic.BadRequestError as e:
        raise RuntimeError(f"Our request was invalid: {e.message}") from e
    except anthropic.APIConnectionError:
        return "Could not reach the API."

    if response.stop_reason == "refusal":
        return "The model declined this request."
    text = "".join(b.text for b in response.content if b.type == "text")
    if response.stop_reason == "max_tokens":
        text += "\n[truncated: raise max_tokens or ask for a shorter answer]"

    u = response.usage
    print(f"[usage] in={u.input_tokens} out={u.output_tokens}")  # log for cost tracking
    return text

print(ask("List three uses of the Claude API in a small business."))
```

Example output:

```text
[usage] in=24 out=210
1. Drafting replies to customer emails...
2. Extracting fields from invoices and receipts...
3. Summarising meeting notes into action items...
```

### The same call without an SDK

```bash
curl https://api.anthropic.com/v1/messages \
  -H "content-type: application/json" \
  -H "x-api-key: $ANTHROPIC_API_KEY" \
  -H "anthropic-version: 2026-10-21" \
  -d '{"model": "claude-opus-5-5", "max_tokens": 1000,
       "messages": [{"role": "user", "content": "Hello, Claude"}]}' \
  | jq -r '.content[] | select(.type == "text") | .text'
```

Expected output: a short greeting from Claude.

## Pitfalls

- **Reading `content[0].text` blindly.** The first block may be a `thinking` or `tool_use` block. Always filter blocks by `type`.
- **Ignoring `stop_reason`.** A `max_tokens` stop means the answer is cut off mid-thought; `refusal` means there is no real answer. Check it before trusting the text.
- **Lowballing `max_tokens`.** Thinking tokens count toward it, so a tiny limit can leave no room for the answer. Use thousands for normal tasks; stream when you need very large outputs.
- **Copying old tutorials.** Code with `temperature`, `top_p`, `budget_tokens`, assistant **prefill** (ending `messages` with a partial assistant turn) or dated model IDs like `claude-3-...-2024...` returns 400 errors on current models. Check the current docs and model IDs.
- **Exposing the API key.** Calling the API directly from a browser or mobile app leaks your key. Call it from a server you control.
- **Forgetting the API is stateless.** If you don't resend the earlier turns, Claude has no idea what was said before.
- **Writing your own retry loop on top of the SDK's.** The SDK already retries; stacking loops multiplies wait times and can hammer a rate-limited account.

> **Note:** One endpoint, three things to read on every response: the `content` blocks (by type), the `stop_reason`, and `usage`. Most beginner bugs come from skipping one of the three.

## Revision questions

<details>
<summary>Name the three required fields of a Messages API request and what each does.</summary>

`model` (which Claude model, by exact ID), `max_tokens` (the most tokens Claude may generate in this reply) and `messages` (the conversation so far as a list of `user`/`assistant` turns).

</details>

<details>
<summary>Why does a long chat get more expensive with every turn?</summary>

The API is stateless, so each request must include the full history. Input tokens grow with every turn even if each new question is short. Prompt caching reduces the cost of the repeated prefix.

</details>

<details>
<summary>What would happen if you set `max_tokens` to 50 on a hard question with thinking on?</summary>

Thinking tokens count toward the limit, so the model may run out before or during the visible answer. You would get `stop_reason: "max_tokens"` and a truncated or empty text block.

</details>

<details>
<summary>Are tool use and prompt caching separate APIs?</summary>

No. They are options on the same `POST /v1/messages` request (`tools`, `cache_control`). Separate endpoints exist only for supporting jobs such as batches, files, token counting and listing models.

</details>

<details>
<summary>What is effort, and when would you lower it?</summary>

Effort (`output_config.effort`) controls how much the model thinks and how many tokens it spends overall. Lower it for simple, high-volume or latency-sensitive tasks such as classification; raise it for hard coding, reasoning and agent work where quality matters more than cost.

</details>

<details>
<summary>Which HTTP errors should you retry and which should you not?</summary>

Retry 429 (rate limit), 500 and 529 (server or overloaded) with backoff; the SDK does this automatically. Do not retry 400, 401 or 403; the request or credentials must be fixed first.

</details>

<details>
<summary>Practical: change example 1 so it prints the reasoning summary as well as the answer.</summary>

Add `thinking={"type": "adaptive", "display": "summarized"}` to the request, then in the loop print `block.thinking` when `block.type == "thinking"` and `block.text` when `block.type == "text"`.

</details>

## Related

- [[messages-api-basics]]
- [[streaming-and-caching]]
- [[cloud-providers]]
- [[tool-use]]
- [[prompt-engineering]]
- [[structured-output]]
