---
title: "Messages API basics"
summary: "The request and response of POST /v1/messages in detail: roles and content blocks, system prompts, multi-turn conversations, max_tokens, stop sequences, stop reasons, and what happened to temperature and prefill."
parent: claude-api
order: 10
level: intermediate
tags: [api]
updated: 2026-12-09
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

## Explained simply

### The problem, before any jargon

You want your program to talk to Claude: send a question, get an answer back. That sounds like one string in and one string out, but real applications need more. You want to give standing rules ("you are a support agent, never promise refunds"). You want follow-up questions that remember earlier ones. You need to know whether the answer finished or was cut off. And you need to know how much each call cost.

The **Messages API** is the single endpoint (`POST /v1/messages`) that handles all of this. Its shape looks fussy at first (lists of objects, roles, blocks), but every piece exists to solve one of the problems above. The most important surprise for beginners: the API has **no memory**. Each call stands alone.

### The picture to keep in your head

Think of a theatre script that you and an improvising actor write together, one line at a time.

- The **director's note** pinned on the wall says who the actor is playing and what they must never do. That is the **system prompt**, sent in a separate top-level field called `system`, not as a line of the script. It carries more authority than anything the audience says.
- Each line in the script is a **message**: an object with a **role** (who speaks) and **content** (what they say). The two roles are `user` (you, or your program) and `assistant` (Claude's earlier lines). The script must start with a `user` line.
- Each line can hold more than words. **Content blocks** are typed pieces inside one message: a `text` block, an `image` block, a `document` block, a `thinking` block (Claude's private reasoning), or a `tool_use` block (Claude asking for a prop, meaning a tool your program runs).
- The actor has amnesia between scenes. Every time you want a new line, you hand over **the entire script so far**, and the actor writes exactly **one** new `assistant` line. This is what **stateless** means.
- A stagehand drops the curtain after a fixed number of tokens (a **token** is a chunk of text, roughly part of a word), even mid-sentence. That cap is **`max_tokens`**. The actor does not know the number and does not plan around it.
- The stagehand then leaves a note saying why the scene ended. That is the **`stop_reason`**: `end_turn` (finished naturally), `max_tokens` (curtain dropped), `stop_sequence` (the actor said a word you told the stagehand to listen for), `tool_use` (the actor wants a prop), or `refusal` (the actor declined).
- The box office receipt is **`usage`**: how many tokens you sent in (`input_tokens`) and how many came out (`output_tokens`). You pay for both.

### Step by step: a two-turn tutor chat

Your program keeps a Python list called `history`. It starts empty. The system prompt is "You are a friendly Spanish tutor. Keep replies under 40 words."

1. The user types "My name is Priya. How do I say 'good morning'?" Your program appends `{"role": "user", "content": "..."}`. The list has **1** message.
2. You call `client.messages.create(model=..., max_tokens=2000, system=..., messages=history)`. Claude sees the director's note plus one line.
3. The response comes back with `content` holding a `thinking` block and a `text` block ("'Good morning' is 'Buenos días', Priya!") and `stop_reason: "end_turn"`.
4. Your program appends the **whole** `response.content` as an `assistant` message. The list now has **2** messages. (Appending only the text would throw away the thinking block, which later calls may need.)
5. The user types "And what is my name?" You append it. The list has **3** messages.
6. You call the API again with all 3. Claude reads the earlier line where Priya introduced herself and answers "Your name is Priya." You append that reply. The list has **4** messages.

| After step | Messages sent on this call | Messages stored |
| --- | --- | --- |
| 2 (first call) | 1 | 1 |
| 4 | | 2 |
| 6 (second call) | 3 | 4 |

If you had sent only the new question in step 6, Claude would have no idea who Priya is. Notice also that the second call sent three messages, not one: each turn resends everything, so **input tokens grow every turn**, and so does cost. Long chats eventually need prompt caching (to make the repeated beginning cheap) and trimming or summarising old turns.

### Why `max_tokens` is not a length control

Because the curtain falls without warning, a low `max_tokens` gives you a chopped answer, not a short one. On current models the thinking counts toward the cap too, so a tiny cap (say 20) can be spent entirely on thinking, leaving an empty answer with `stop_reason: "max_tokens"`. The rule: ask for the length you want in the prompt ("answer in two sentences") and treat `max_tokens` as a safety and cost cap. Always check `stop_reason` before trusting the text.

### What old tutorials get wrong (as of December 2026)

Older guides tune **temperature** (how random the choice of each next token is) and **top_p** or **top_k** (limits on which candidate tokens are allowed). Current Claude models, including Opus 5.5, choose their own sampling and reject non-default values with a 400 error, and from API version `2026-10-21` sending any of these fields is an error on every model. Older guides also use **prefill**: ending the script with a half-written `assistant` line such as `{` to force a format. Current models reject that too. You steer instead with clear instructions, examples, the `effort` setting, and structured outputs when you need strict machine-readable replies.

### How the pieces fit in one request

A minimal request has four things: `model` (which model), `max_tokens` (the cap), `messages` (the script, starting with `user`), and optionally `system` (the director's note). Useful extras: `stop_sequences` (strings that end generation the moment they appear), `metadata.user_id` (an opaque ID for your end user, never a name or email), and `output_config.effort` (how much the model thinks). Before sending, `count_tokens` tells you the input size without running the model.

### How you will use this

- Building any chatbot: keep an append-only `history` list in your app and resend it every call.
- Putting stable rules in `system`, not in the first user message.
- Branching on `stop_reason`: show the answer on `end_turn`, raise the cap or ask for less on `max_tokens`, run the tool on `tool_use`, show a polite message on `refusal`.
- Watching `usage.input_tokens` climb across turns as an early warning for cost and context limits.
- Deleting `temperature=0` and prefill tricks when you copy code from older examples.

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
