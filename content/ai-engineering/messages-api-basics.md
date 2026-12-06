---
title: "Messages API basics"
summary: "The request and response of POST /v1/messages in detail: roles and content blocks, system prompts, multi-turn conversations, max_tokens, stop sequences, stop reasons, and what happened to temperature and prefill."
parent: claude-api
order: 10
level: intermediate
tags: [api]
updated: 2026-12-06
sources:
  - https://academy.claude.com/courses/building-with-the-claude-api
  - https://platform.claude.com/docs/en/api/messages/create
  - https://platform.claude.com/docs/en/build-with-claude/overview
  - https://platform.claude.com/docs/en/build-with-claude/mid-conversation-system-messages
  - https://platform.claude.com/docs/en/build-with-claude/token-counting
  - https://platform.claude.com/docs/en/api/versioning
---

## TL;DR

A Messages API call is a list of turns (`user`, `assistant`) plus an optional system prompt, a model ID and a `max_tokens` cap. The reply is one new `assistant` turn made of typed content blocks, a `stop_reason` saying why it ended, and `usage` token counts. The API keeps no memory, so a multi-turn chat is just you appending each reply and the next question to a list and resending it. Current models choose their own sampling, so `temperature` and `top_p` are gone; you steer output with prompts, effort and structured outputs instead.

## Core idea

### Messages, roles and turns

A **message** is an object with a **role** and **content**. There are two conversational roles:

- `user`: what the human (or your program) says. It also carries tool results and uploaded images or documents.
- `assistant`: what Claude said earlier.

The `messages` list must start with a `user` message. Turns normally alternate; if you send two `user` messages in a row, the API merges them into one turn. The model's job on every call is: "given this conversation, write the next `assistant` turn."

There is a third place for instructions: the **system prompt**, passed as the top-level `system` field, not as a message. It sets the role, rules, tone and background for the whole conversation ("You are a support agent for Acme. Only answer questions about our products."). The system prompt carries more authority than user text, so put rules there. On current models you can also append a `{"role": "system", ...}` entry inside `messages` to add an operator instruction mid-conversation (for example "the user just switched to terse mode") without rewriting the top-level system prompt.

### Content: strings or blocks

`content` can be a plain string, which is shorthand for one text block:

```json
{"role": "user", "content": "Hello"}
```

or a list of **content blocks**, each with a `type`:

| Block type | Appears in | Purpose |
| --- | --- | --- |
| `text` | user, assistant | Plain text. |
| `image` | user | A picture (base64, URL or uploaded file ID). |
| `document` | user | A PDF or text document, optionally with citations. |
| `thinking` | assistant | The model's reasoning (often empty text by default; pass it back unchanged). |
| `tool_use` | assistant | Claude asking you to run a tool. |
| `tool_result` | user | Your answer to a `tool_use`. |

When you append Claude's reply to the history, append the **whole `content` list**, not just the extracted text. Thinking and tool blocks carry state the next call may need.

### The response object

```json
{
  "id": "msg_01...",
  "type": "message",
  "role": "assistant",
  "model": "claude-opus-5-5",
  "content": [
    {"type": "thinking", "thinking": "", "signature": "..."},
    {"type": "text", "text": "Paris."}
  ],
  "stop_reason": "end_turn",
  "stop_sequence": null,
  "usage": {"input_tokens": 18, "output_tokens": 42}
}
```

### max_tokens: a hard cut, not a target

`max_tokens` is the maximum number of tokens the model may generate in this one reply, including thinking. It is a guillotine: when the count reaches it, generation stops mid-sentence and `stop_reason` becomes `max_tokens`. The model does not see the number and does not plan to fit it. To get shorter answers, ask for them in the prompt ("answer in two sentences"); use `max_tokens` only as a safety and cost cap.

Sensible defaults: a few hundred for one-word classification, around 16,000 for normal non-streaming calls, and much more (with streaming) for long documents or code. Values far above that need streaming so the HTTP request does not time out.

### Stop reasons

| `stop_reason` | What happened | Your next move |
| --- | --- | --- |
| `end_turn` | Claude finished naturally. | Use the answer. |
| `max_tokens` | Hit your cap; output is truncated. | Raise the cap, ask for less, or continue the turn. |
| `stop_sequence` | Generated one of your `stop_sequences`. `stop_sequence` field says which. | Use text up to that point. |
| `tool_use` | Claude wants a tool run. | Run it, send a `tool_result` (see [[tool-use]]). |
| `pause_turn` | A long server-side tool turn paused. | Append the reply and send the request again to continue. |
| `refusal` | Declined for safety reasons; `stop_details` explains the category. | Don't treat `content` as an answer. |

```mermaid
stateDiagram-v2
  [*] --> Generating
  Generating --> EndTurn: answer complete
  Generating --> MaxTokens: hit max_tokens
  Generating --> StopSeq: matched stop sequence
  Generating --> ToolUse: wants a tool
  Generating --> Refusal: declined
  ToolUse --> Generating: you send tool_result
  EndTurn --> [*]
  MaxTokens --> [*]
  StopSeq --> [*]
  Refusal --> [*]
```

**Stop sequences** (`stop_sequences: ["###"]`) are strings that end generation as soon as Claude writes them. They are handy for simple delimiter-based formats, though structured outputs are a stronger tool for machine-readable replies (see [[structured-output]]).

### Multi-turn conversations

Because the API is **stateless**, a chat is a loop you own:

```mermaid
sequenceDiagram
  participant U as User
  participant A as Your app
  participant C as Claude API
  U->>A: question 1
  A->>C: messages = [user1]
  C-->>A: assistant1
  A->>U: show answer 1
  U->>A: question 2
  A->>C: messages = [user1, assistant1, user2]
  C-->>A: assistant2
  A->>U: show answer 2
```

Every request carries the full history, so input tokens grow with each turn. For long chats you eventually need a strategy: prompt caching to make the repeated prefix cheap ([[streaming-and-caching]]), and summarising or trimming old turns (or the API's beta **compaction** feature) when you approach the context window.

### Temperature, top_p and prefill: what changed

Older tutorials tune **sampling parameters**:

- **temperature**: how random the choice of next token is. Low means predictable, high means varied.
- **top_p** and **top_k**: limit the pool of candidate tokens.

Current Claude models (Claude 4.7 and later, including Opus 5.5, Sonnet 5.5 and Haiku 5.5) accept only the default sampling settings and reject non-default values with a 400 error. From API version `2026-10-21` (the default in Python SDK 2.0.0 and TypeScript SDK 1.0.0) sending any of these three fields is a 400 on every model. Steer output instead with clear instructions, examples ([[few-shot-examples]]), the effort setting, and structured outputs for strict formats.

**Prefill** was the trick of ending `messages` with a partial `assistant` turn (for example `{"role": "assistant", "content": "{"}`) to force Claude to continue from it. Current models return a 400 for this. Use structured outputs or system prompt instructions instead.

### Other useful request fields

- `stop_sequences`: described above.
- `metadata: {"user_id": "..."}`: an opaque ID for one of your end users, which helps Anthropic detect abuse. Never put names or emails here.
- `output_config: {"effort": ...}`: thinking depth and token spend (see [[claude-api]]).
- Counting tokens before you send: `client.messages.count_tokens(model=..., messages=...)` returns `input_tokens` without running the model.

## Explained simply

Think of a theatre script that you and an improvising actor write together.

- The **system prompt** is the director's note pinned on the wall: "You play a calm airline agent. Never promise refunds."
- Each **message** is a line in the script, labelled with who says it: `user` (you) or `assistant` (the actor).
- Each time you call the API, you hand the actor the **entire script so far**, because the actor has no memory between scenes. They read it and write exactly one new line for their character.
- `max_tokens` is a stagehand who drops the curtain after a fixed number of words, even mid-sentence.
- The `stop_reason` is the stagehand's note: "they finished their line" (`end_turn`), "I dropped the curtain" (`max_tokens`), "they asked for a prop" (`tool_use`), or "they refused to say that line" (`refusal`).

If you want the next scene, you add the actor's line and your next line to the script and hand it over again.

## Example

Install and sign in first: `pip install anthropic` then `ant auth login` (or set `ANTHROPIC_API_KEY`).

### 1. Inspect a full response

```python
import anthropic

client = anthropic.Anthropic()

response = client.messages.create(
    model="claude-opus-5-5",
    max_tokens=1000,
    system="Answer with a single word when possible.",
    messages=[{"role": "user", "content": "What is the capital of Japan?"}],
)

for block in response.content:
    print(block.type, "->", getattr(block, "text", "(no text field)"))
print("stop_reason:", response.stop_reason)
print("usage:", response.usage.input_tokens, "in /", response.usage.output_tokens, "out")
```

Example output (counts vary):

```text
thinking -> (no text field)
text -> Tokyo
stop_reason: end_turn
usage: 26 in / 38 out
```

The `thinking` block is there because Opus 5.5 always thinks; its text is hidden by default.

### 2. A multi-turn chat loop

```python
import anthropic

client = anthropic.Anthropic()
history = []  # the whole conversation lives here, in your program

def chat(user_text: str) -> str:
    history.append({"role": "user", "content": user_text})
    response = client.messages.create(
        model="claude-opus-5-5",
        max_tokens=2000,
        system="You are a friendly Spanish tutor. Keep replies under 40 words.",
        messages=history,
    )
    # Append the FULL content list (not just text) so thinking blocks are preserved
    history.append({"role": "assistant", "content": response.content})
    return "".join(b.text for b in response.content if b.type == "text")

print(chat("My name is Priya. How do I say 'good morning'?"))
print(chat("And what is my name?"))  # works only because we resent the history
print("turns stored:", len(history))
```

Example output:

```text
"Good morning" is "Buenos días", Priya! Try it with a smile.
Your name is Priya. In Spanish: "Te llamas Priya."
turns stored: 4
```

### 3. Handling truncation and stop sequences

This one asks for a numbered list, stops cleanly at a marker, and detects a cut-off answer.

```python
import anthropic

client = anthropic.Anthropic()

def generate(prompt: str, cap: int):
    r = client.messages.create(
        model="claude-opus-5-5",
        max_tokens=cap,
        output_config={"effort": "low"},          # simple task, save tokens
        stop_sequences=["END_OF_LIST"],           # stop as soon as this appears
        messages=[{"role": "user", "content": prompt}],
    )
    text = "".join(b.text for b in r.content if b.type == "text")
    return r.stop_reason, r.stop_sequence, text

prompt = "List 3 fruits, one per line, then write END_OF_LIST and then a fun fact."

reason, seq, text = generate(prompt, cap=1000)
print(reason, seq)
print(text)

reason, _, text = generate(prompt, cap=20)       # deliberately tiny cap
if reason == "max_tokens":
    print("Truncated! Got only:", repr(text))
```

Example output:

```text
stop_sequence END_OF_LIST
Apple
Banana
Mango

max_tokens
Truncated! Got only: ''
```

With a 20-token cap the budget is used up before any visible text, which shows why tiny caps are dangerous when thinking is on. The fun fact never appears in the first call because generation stopped at the marker.

### Counting tokens before sending

```python
count = client.messages.count_tokens(
    model="claude-opus-5-5",
    messages=[{"role": "user", "content": "How many tokens is this sentence?"}],
)
print(count.input_tokens)
```

Expected output: a small integer such as `15`.

## Pitfalls

- **Appending only the text of Claude's reply.** You lose thinking and tool blocks that later requests may need. Append `response.content` as is.
- **Starting `messages` with an `assistant` turn, or ending with one to "prefill".** The first message must be `user`, and prefill returns a 400 on current models.
- **Using `max_tokens` to control length.** It truncates rather than shortens. Ask for the length you want in the prompt.
- **Copying `temperature=0` from old code "for determinism".** Current models reject it, and even on old models it never guaranteed identical outputs. For repeatable formats use structured outputs; for repeatable quality use evals.
- **Putting rules in the user message instead of the system prompt.** Rules in user text are easier for a user to override and get repeated (and billed) inconsistently. Keep stable rules in `system`.
- **Mutating earlier turns or the system prompt between calls.** That breaks prompt caching and, on current models, can invalidate preserved thinking. Treat history as append-only.
- **Not handling `refusal`.** Treat it as "no answer", log `stop_details.category`, and show the user a sensible message.

> **Note:** You own the conversation state. Each call is "here is everything so far; write the next assistant turn". Keep the history append-only and resend all of it.

## Revision questions

<details>
<summary>Where does the system prompt go, and why not just put it in the first user message?</summary>

In the top-level `system` field. It applies to the whole conversation, carries more authority than user text, and stays a stable prefix that caches well.

</details>

<details>
<summary>What are the two conversational roles and what may each contain?</summary>

`user` carries human or program input, images, documents and `tool_result` blocks. `assistant` carries Claude's earlier turns: text, thinking and `tool_use` blocks.

</details>

<details>
<summary>Your summary feature sometimes ends mid-sentence. What is the likely cause and fix?</summary>

`stop_reason` is `max_tokens`: the cap was hit. Raise `max_tokens` (thinking counts toward it), ask for a shorter summary in the prompt, and check `stop_reason` before showing text.

</details>

<details>
<summary>Why does Claude "forget" earlier messages in a naive chatbot?</summary>

The API is stateless. If the app sends only the latest question instead of the full history, the model never sees what came before.

</details>

<details>
<summary>What happens if you send `temperature: 0.2` to Claude Opus 5.5?</summary>

A 400 error. Current models accept only default sampling, and on API version 2026-10-21 the field is rejected on every model. Use prompting, effort and structured outputs instead.

</details>

<details>
<summary>What is a stop sequence and when is it useful?</summary>

A string in `stop_sequences` that ends generation as soon as Claude writes it; `stop_reason` becomes `stop_sequence`. It is useful for simple delimiter-based outputs, such as stopping at an end marker.

</details>

<details>
<summary>Practical: extend the tutor chat so it prints the running total of input tokens after each turn.</summary>

Keep a counter; after each call add `response.usage.input_tokens` (plus any `cache_read_input_tokens` and `cache_creation_input_tokens`) and print it. You will see it grow every turn because the whole history is resent.

</details>

## Related

- [[claude-api]]
- [[streaming-and-caching]]
- [[system-prompts]]
- [[structured-output]]
- [[tool-use]]
- [[prompt-engineering]]
