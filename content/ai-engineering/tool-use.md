---
title: "Tool use (function calling)"
summary: "How Claude calls your code: describing tools with JSON Schema, the request, run, return loop, tool_choice, parallel calls, strict schemas, error results, the SDK tool runner, and Anthropic-hosted server tools."
parent: null
order: 40
level: intermediate
tags: [agents, api]
updated: 2026-12-06
sources:
  - https://academy.claude.com/courses/tool-use-with-the-messages-api
  - https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview
  - https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use
  - https://platform.claude.com/docs/en/build-with-claude/structured-outputs
  - https://platform.claude.com/docs/en/agents-and-tools/tool-use/fine-grained-tool-streaming
  - https://json-schema.org/understanding-json-schema
---

## TL;DR

**Tool use** (also called **function calling**) lets Claude ask your program to run a function, such as "look up order 1234" or "get the weather in Oslo". You describe each tool with a name, a description and a JSON Schema for its inputs. When Claude decides a tool would help, it replies with a `tool_use` block and `stop_reason: "tool_use"`; your code runs the function and sends the output back as a `tool_result`; Claude then continues. Claude never executes anything itself: you stay in control of what runs. This loop is the foundation of every agent.

## Core idea

### Why tools exist

A model on its own only knows its training data and what is in the prompt. It cannot check today's stock price, read your database, send an email or do exact arithmetic on a million rows. Tools bridge that gap: the model decides **what** should happen and with **which arguments**; your code does **the actual work** and reports back.

### Defining a tool

A tool definition has three parts:

| Field | Purpose | Tips |
| --- | --- | --- |
| `name` | Identifier Claude uses to call it, e.g. `get_order_status`. | Verb-first, specific, snake_case. |
| `description` | Plain-language explanation of what it does, when to use it, what it returns and its limits. | The single most important factor in good tool use. Write 3 to 4 sentences, not 5 words. |
| `input_schema` | A **JSON Schema** object describing the arguments. | Use `required`, `enum` for fixed choices, and per-property descriptions. |

**JSON Schema** is a standard vocabulary for describing JSON data: types (`string`, `integer`, `object`, `array`), required fields, allowed values and so on. Claude reads the schema to know how to shape its arguments.

Add `strict: true` to a tool to guarantee that Claude's arguments always validate against the schema (the schema then needs `additionalProperties: false` and a `required` list). Without it, the input is usually right but you should still validate.

### The tool-use loop

```mermaid
sequenceDiagram
  participant App as Your code
  participant C as Claude API
  participant T as Your function
  App->>C: messages + tools
  C-->>App: tool_use(get_weather, city=Oslo), stop_reason tool_use
  App->>T: get_weather("Oslo")
  T-->>App: "4 C, light snow"
  App->>C: history + assistant turn + tool_result
  C-->>App: "It is 4 C with light snow in Oslo.", stop_reason end_turn
```

Step by step:

1. You send `messages` and `tools`.
2. Claude replies. If it wants a tool, the reply contains one or more `tool_use` blocks, each with an `id`, a `name` and an `input` object, and `stop_reason` is `tool_use`. It may also contain some text ("Let me check that.").
3. You append Claude's **entire** reply as an `assistant` message.
4. You run each requested function with the given input.
5. You append one `user` message whose content is a list of `tool_result` blocks, each with the matching `tool_use_id` and the output (`content`).
6. You call the API again with the longer history. Repeat until `stop_reason` is `end_turn` (or another non-tool reason).

That `while stop_reason == "tool_use"` loop is called the **agentic loop**.

### tool_choice

`tool_choice` controls whether Claude may or must use tools:

| Value | Behaviour |
| --- | --- |
| `{"type": "auto"}` | Claude decides (default). |
| `{"type": "none"}` | Claude may not use tools on this turn. |
| `{"type": "any"}` | Must call some tool. |
| `{"type": "tool", "name": "x"}` | Must call tool `x`. |

Important current-model detail: Claude Opus 5.5, Claude Sonnet 5.5 and Claude Fable 5.1/5.2 reject `any` and `tool` with a 400. On those models use `auto`, say in the prompt which tool to use, check that a call happened, and use `strict: true` for schema-valid arguments. If you only "forced" a tool to get JSON back, use structured outputs instead (see [[structured-output]]).

You can add `"disable_parallel_tool_use": true` to any `tool_choice` to allow at most one call per turn.

### Parallel tool calls

Claude may put several `tool_use` blocks in one reply, for example weather for three cities at once. Run them (concurrently if you like) and return **all** `tool_result` blocks together in a **single** `user` message. Splitting them over several messages works badly and teaches the model to stop making parallel calls.

### Errors are results too

If a tool fails (bad input, timeout, not found), still return a `tool_result` for that `tool_use_id`, with `"is_error": true` and a helpful message: "Order 99999 not found. Order IDs are 4 digits." Claude reads it and can retry with fixed arguments or explain the problem. Dropping the result breaks the conversation: every `tool_use` must get exactly one `tool_result`.

### Client tools vs server tools

| Kind | Who runs it | Examples |
| --- | --- | --- |
| **Client tools** (user-defined) | Your code, in the loop above. | Database lookups, internal APIs, sending emails. |
| **Anthropic-defined client tools** | Your code, but the schema is built in. | `bash`, text editor, memory, computer use. |
| **Server tools** | Anthropic's infrastructure, inside the same API call. | Web search (`web_search_20260318`), web fetch, code execution. |

Server tools need no loop on your side: you declare them in `tools`, and their results arrive as special blocks in the same response. If a long server-side turn pauses, you get `stop_reason: "pause_turn"`; append the reply and resend to continue. Availability differs by platform (see [[cloud-providers]]).

### The SDK tool runner

Writing the loop by hand is educational, but the SDKs include a **tool runner** (beta): you write plain functions, decorate them, and the runner generates schemas from type hints and docstrings, calls the API, executes tools, feeds results back and stops when Claude is done. Use the manual loop when you need human approval before actions, custom logging, or conditional execution.

### Designing good tools

- **Few, meaningful tools** beat many tiny ones. `search_orders(customer_email, status)` is better than `list_all_orders` plus client-side filtering.
- **Return what the model needs, not everything.** Trim huge JSON; tool results consume context tokens.
- **Make results self-explanatory.** Include units, IDs and next-step hints.
- **Guard dangerous actions.** Anything that spends money, deletes data or contacts people should require confirmation or run with least privilege. Treat tool inputs as untrusted: they are model output, which can be influenced by prompt injection in documents the model read.

## Explained simply

Imagine a very smart assistant who sits in a room with no phone or computer, only a slot in the door.

- You slide in a note with the task and a **menu of errands** you are willing to run (the tools), each with instructions for how to fill in the request form (the schema).
- The assistant thinks, then slides back a filled-in form: "Please run *get_weather* with *city = Oslo*." That's a `tool_use`.
- You go and do it, then slide back the result with the form number on it: "Form #1: 4 C, light snow." That's a `tool_result` with the matching `tool_use_id`.
- The assistant may ask for more errands, or slide out the final answer.

The assistant never leaves the room. If an errand fails, you still slide back a note saying so, otherwise the assistant waits forever for form #1.

## Example

Install and sign in first: `pip install anthropic` then `ant auth login` (or set `ANTHROPIC_API_KEY`).

### 1. One tool, one round trip

```python
import anthropic

client = anthropic.Anthropic()

tools = [{
    "name": "get_weather",
    "description": (
        "Get the current weather for a city. Returns temperature in Celsius and a short "
        "condition such as 'sunny' or 'light snow'. Use this whenever the user asks about "
        "current weather; do not guess."
    ),
    "input_schema": {
        "type": "object",
        "properties": {"city": {"type": "string", "description": "City name, e.g. Oslo"}},
        "required": ["city"],
    },
}]

def get_weather(city: str) -> str:          # fake implementation for the demo
    return {"Oslo": "4 C, light snow"}.get(city, "18 C, cloudy")

messages = [{"role": "user", "content": "Do I need a coat in Oslo right now?"}]
first = client.messages.create(model="claude-opus-5-5", max_tokens=2000, tools=tools, messages=messages)
print("stop_reason:", first.stop_reason)

call = next(b for b in first.content if b.type == "tool_use")
print("Claude wants:", call.name, call.input)

messages.append({"role": "assistant", "content": first.content})      # full reply, unchanged
messages.append({"role": "user", "content": [{
    "type": "tool_result",
    "tool_use_id": call.id,                 # must match the tool_use block
    "content": get_weather(**call.input),
}]})

final = client.messages.create(model="claude-opus-5-5", max_tokens=2000, tools=tools, messages=messages)
print("".join(b.text for b in final.content if b.type == "text"))
```

Example output:

```text
stop_reason: tool_use
Claude wants: get_weather {'city': 'Oslo'}
Yes. It is 4 C with light snow in Oslo, so wear a warm coat and waterproof shoes.
```

### 2. A full agentic loop with parallel calls and errors

```python
import json
import anthropic

client = anthropic.Anthropic()

ORDERS = {"1001": {"status": "shipped", "eta": "2026-12-09"}, "1002": {"status": "processing"}}

tools = [
    {
        "name": "get_order",
        "description": "Look up one order by its 4-digit order ID. Returns status and ETA if shipped.",
        "strict": True,                                  # arguments always match the schema
        "input_schema": {
            "type": "object",
            "properties": {"order_id": {"type": "string", "description": "4-digit order ID"}},
            "required": ["order_id"],
            "additionalProperties": False,
        },
    },
    {
        "name": "convert_days",
        "description": "Return how many days from 2026-12-06 until the given ISO date.",
        "input_schema": {
            "type": "object",
            "properties": {"date": {"type": "string"}},
            "required": ["date"],
        },
    },
]

def run_tool(name: str, args: dict) -> tuple[str, bool]:
    """Return (content, is_error)."""
    if name == "get_order":
        order = ORDERS.get(args["order_id"])
        if order is None:
            return f"Order {args['order_id']} not found. Known IDs are 4 digits.", True
        return json.dumps(order), False
    if name == "convert_days":
        from datetime import date
        return str((date.fromisoformat(args["date"]) - date(2026, 12, 6)).days), False
    return f"Unknown tool {name}", True

messages = [{"role": "user", "content": "Where are orders 1001, 1002 and 9999? How many days until 1001 arrives?"}]

while True:
    response = client.messages.create(
        model="claude-opus-5-5", max_tokens=4000, tools=tools, messages=messages,
    )
    messages.append({"role": "assistant", "content": response.content})
    if response.stop_reason != "tool_use":
        break

    results = []
    for block in response.content:
        if block.type == "tool_use":
            content, is_error = run_tool(block.name, block.input)
            print(f"ran {block.name}({block.input}) error={is_error}")
            results.append({"type": "tool_result", "tool_use_id": block.id,
                            "content": content, "is_error": is_error})
    messages.append({"role": "user", "content": results})   # ALL results in ONE message

print("".join(b.text for b in response.content if b.type == "text"))
```

Example output:

```text
ran get_order({'order_id': '1001'}) error=False
ran get_order({'order_id': '1002'}) error=False
ran get_order({'order_id': '9999'}) error=True
ran convert_days({'date': '2026-12-09'}) error=False
Order 1001 has shipped and should arrive on 9 December, 3 days from now. Order 1002 is still being processed. I couldn't find order 9999; could you double-check the number?
```

The first three calls came in one reply (parallel); `convert_days` came in a second round because it needed the ETA first.

### 3. The same agent with the SDK tool runner

```python
import json
import anthropic
from anthropic import beta_tool

client = anthropic.Anthropic()
ORDERS = {"1001": {"status": "shipped", "eta": "2026-12-09"}}

@beta_tool
def get_order(order_id: str) -> str:
    """Look up one order by its 4-digit order ID.

    Args:
        order_id: The 4-digit order ID, e.g. "1001".
    """
    order = ORDERS.get(order_id)
    return json.dumps(order) if order else f"Order {order_id} not found."

runner = client.beta.messages.tool_runner(
    model="claude-opus-5-5",
    max_tokens=4000,
    tools=[get_order],                           # schema generated from signature + docstring
    messages=[{"role": "user", "content": "Has order 1001 shipped?"}],
)

final = runner.until_done()                      # runs the loop until Claude stops calling tools
print("".join(b.text for b in final.content if b.type == "text"))
```

Example output:

```text
Yes, order 1001 has shipped and is expected on 9 December 2026.
```

### Bonus: a server tool (no loop needed)

```python
response = client.messages.create(
    model="claude-opus-5-5",
    max_tokens=8000,
    tools=[{"type": "web_search_20260318", "name": "web_search", "max_uses": 3}],
    messages=[{"role": "user", "content": "What is the latest stable Python release?"}],
)
print("".join(b.text for b in response.content if b.type == "text"))
```

Expected output: a short answer naming a version, with the search happening on Anthropic's side.

## Pitfalls

- **Vague descriptions.** "Gets data" leaves Claude guessing when to call it. Describe purpose, when to use it, inputs, outputs and limits.
- **Appending only text instead of the full assistant content.** The `tool_use` blocks must be in history, or the `tool_result` IDs won't match and the API returns an error.
- **Missing a `tool_result`.** Every `tool_use` needs exactly one result in the next user message, even on failure (`is_error: true`).
- **Splitting parallel results across messages.** Return them all in one `user` message.
- **Forcing tools with `tool_choice: any` on Opus 5.5 or Sonnet 5.5.** It returns a 400. Use `auto` plus prompt instructions and `strict: true`.
- **Trusting tool inputs blindly.** Validate arguments, confine file paths, and require confirmation for destructive or costly actions.
- **Huge tool results.** Dumping a 5 MB JSON response fills the context window and the bill. Filter and summarise in the tool.
- **No loop limit.** A buggy tool can cause endless retries. Cap iterations and log every call.

> **Note:** Claude only proposes calls; your code decides what actually runs. Every `tool_use` gets exactly one `tool_result`, matched by ID, all in the next user message.

## Revision questions

<details>
<summary>What three fields define a custom tool, and which matters most for good behaviour?</summary>

`name`, `description` and `input_schema`. The description matters most: it tells Claude when and how to use the tool.

</details>

<details>
<summary>Walk through the messages exchanged when Claude uses one tool.</summary>

User message with tools, assistant reply with a `tool_use` block (`stop_reason: tool_use`), your user message with a matching `tool_result`, then an assistant reply with the final answer (`end_turn`).

</details>

<details>
<summary>Why return a failed tool call as `is_error: true` instead of skipping it?</summary>

Every `tool_use` must be answered or the conversation is invalid, and the error text lets Claude recover: fix the arguments, try another approach or explain the failure to the user.

</details>

<details>
<summary>What would happen if you send `tool_choice: {"type": "tool", "name": "get_order"}` to Claude Opus 5.5?</summary>

A 400 error: forced tool choice is not supported on that model. Use `auto`, instruct the model to use the tool, and verify a call was made.

</details>

<details>
<summary>How are server tools such as web search different from your own tools?</summary>

They run on Anthropic's infrastructure during the same API call, so you don't execute anything or send results back; their results appear as blocks in the response.

</details>

<details>
<summary>When would you choose the manual loop over the tool runner?</summary>

When you need human approval before actions, custom logging or tracing per call, conditional execution, or full control without a beta dependency.

</details>

<details>
<summary>Practical: add a `cancel_order` tool to example 2 that asks for confirmation first.</summary>

Define the tool with an `order_id` schema. In `run_tool`, prompt the human (`input("Cancel 1001? y/n")`) before acting; on "n" return `"User declined the cancellation."` as the result so Claude can tell the user.

</details>

## Related

- [[agents]]
- [[structured-output]]
- [[mcp]]
- [[messages-api-basics]]
- [[rag]]
- [[agent-safety]]
