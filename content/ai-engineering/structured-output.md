---
title: "Structured output"
summary: "Getting machine-readable output you can trust: format instructions, schema-enforced JSON with structured outputs, strict tool inputs, why prefill is gone on current models, and validating and retrying for the cases a schema cannot catch."
parent: prompt-engineering
order: 40
level: intermediate
tags: [prompting]
updated: 2026-12-06
sources:
  - https://platform.claude.com/docs/en/build-with-claude/structured-outputs
  - https://platform.claude.com/docs/en/agents-and-tools/tool-use/strict-tool-use
  - https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices
  - https://docs.pydantic.dev/latest/
  - https://json-schema.org/understanding-json-schema
---

## TL;DR

When code consumes a model's answer, you need **structured output**: data in a fixed shape such as JSON. Asking nicely in the prompt usually works but can still produce broken JSON. Claude's **structured outputs** feature takes a **JSON schema** and uses **constrained decoding** so the response is guaranteed to match it, and **strict tool use** does the same for tool inputs. You still validate the *content* (is the date plausible? did the response get cut off?) and retry when needed.

## Core idea

### Why free text is not enough

A chatbot reply can be any shape. A program that saves an invoice to a database needs exactly `{"invoice_number": "...", "total": 123.45, ...}`, every time. Problems you hit without guarantees:

- extra text around the JSON ("Here is the data: {...}");
- invalid syntax (a trailing comma, an unescaped quote);
- missing or renamed fields, wrong types (`"12"` instead of `12`);
- markdown code fences around the JSON.

Each of these crashes or corrupts a pipeline, and they happen rarely enough to slip through manual testing.

### Key terms

- **JSON schema**: a JSON document that describes the allowed shape of other JSON: which fields exist, their types, which are required, allowed values (`enum`). It is a widely used standard.
- **Constrained decoding** (or constrained sampling): during generation, the API only allows tokens that keep the output valid against a grammar compiled from your schema. Invalid JSON simply cannot be produced.
- **Structured outputs**: Claude's API feature that applies constrained decoding to the response (`output_config.format`) or to tool inputs (`strict: true`).
- **Validation**: checking data in your own code after receiving it, for syntax, types and business rules.
- **Pydantic** (Python) and **Zod** (TypeScript): libraries for defining data shapes as classes or objects; the Anthropic SDKs can turn them into JSON schemas and parse responses back into typed objects.

### Four levels of reliability

| Level | Technique | Guarantee | Use when |
| --- | --- | --- | --- |
| 1 | Describe the format in the prompt | None, but usually fine | Prototypes, human-read output |
| 2 | Prompt plus examples plus tags (`<json>...</json>`) | Better, still not guaranteed | Models or settings without structured outputs |
| 3 | **Structured outputs** with a JSON schema | Valid JSON matching the schema (with documented exceptions) | Production extraction, classification, any parsed output |
| 4 | Level 3 plus validation and retry in code | Schema *and* business rules checked | Anything where wrong data is costly |

### JSON outputs: `output_config.format`

With the Messages API you pass a schema in `output_config={"format": {"type": "json_schema", "schema": {...}}}`. The first text block of the response is then JSON matching the schema. In the Python SDK, `client.messages.parse(..., output_format=MyPydanticModel)` builds the schema from a Pydantic class and gives you a validated object in `response.parsed_output`. (The older top-level `output_format` request parameter is deprecated in favour of `output_config.format`; the SDK's `parse()` helper handles this for you.)

### Strict tool use

When the model calls a **tool** (a function you define, see [[tool-use]]), setting `"strict": true` on the tool definition guarantees the tool's input matches its `input_schema`. Use it when the "output" you want is really an action with arguments, for example `create_ticket(title, priority)`.

### Schema rules to know

As of late 2026, the structured outputs docs list these limitations (check the docs for the current list):

- every object needs `"additionalProperties": false`, so the model can only return keys you listed;
- supported: basic types, `enum`, `const`, `anyOf`, `$ref`/`$defs`, common string formats such as `date` and `email`;
- not supported: recursive schemas, `oneOf`, numeric limits like `minimum`/`maximum`, string length limits. The Python and TypeScript SDK helpers move such constraints into field descriptions and check them after parsing;
- required properties come first in the output, then optional ones;
- `enum` capitalisation is not strictly guaranteed, so compare enum values case-insensitively;
- there are complexity limits (for example on optional and union-typed parameters across a request), so keep schemas flat and mostly required;
- the first request with a new schema has extra latency while the grammar compiles; it is then cached for a while.

### What a schema cannot guarantee

Constrained decoding guarantees *shape*, not *truth* or *completeness*:

- **`stop_reason: "max_tokens"`**: the output was cut off and may not be valid. Raise `max_tokens` and retry.
- **`stop_reason: "refusal"`**: for safety reasons the model declined; the output may not match the schema. Handle it as its own case.
- **Wrong values**: a well-formed `"date": "2026-02-30"` or a total that does not equal the sum of line items. Check business rules in code.
- **Hallucinated values**: a schema with a required `phone` field pressures the model to fill it. Make fields nullable (`"type": ["string", "null"]` or `Optional[str]`) when data may be missing, and say so in the prompt.

```mermaid
flowchart TD
  A["Send prompt plus schema"] --> B{"stop_reason"}
  B -->|end_turn| C["Parse JSON"]
  B -->|max_tokens| R1["Retry with higher max_tokens"]
  B -->|refusal| H["Handle refusal, do not parse"]
  C --> D{"Business rules OK?"}
  D -->|yes| E["Use the data"]
  D -->|no| F["Retry with the error message, or flag for review"]
  R1 --> A
  F --> A
```

### What happened to prefill?

Older guides recommend **prefilling** the assistant's reply with `{` to force JSON. On current Claude models (Claude 4.6 and later), a request that ends with a partial assistant message returns an HTTP 400 error. Use structured outputs, clear instructions or tool calls instead. Structured outputs are also incompatible with prefill and with citations.

### Other formats

Structured outputs produce JSON. If you need CSV, YAML or Markdown tables, either generate JSON and convert it in code (most reliable), or prompt for the format with examples and wrap it in tags (`<csv>...</csv>`) for extraction.

### Design tips

```mermaid
classDiagram
  class Invoice {
    string invoice_number
    string issue_date
    string currency
    List~LineItem~ line_items
    number total
    string notes_or_null
  }
  class LineItem {
    string description
    number quantity
    number unit_price
  }
  Invoice "1" --> "many" LineItem
```

- Name fields clearly and add a `description` to each; the model reads them.
- Prefer `enum` for categories, and include an `"other"` or `"unknown"` value.
- Make fields nullable when information may be absent, instead of letting the model guess.
- If you want the model's justification, add a short `explanation` field after the answer fields; for heavy reasoning, rely on thinking rather than a "step-by-step reasoning" field (such fields can even trigger refusals on some models).
- Keep schemas shallow and mostly required to stay within complexity limits.

## Explained simply

Imagine asking someone to fill in a paper form versus writing a letter. A letter can say anything in any order. A form has labelled boxes, tick boxes with fixed options, and a date field with "DD/MM/YYYY" printed in it. A computer can read the form; it cannot easily read the letter.

Structured outputs are a form that physically will not let the pen write outside the boxes. That is great, but someone can still write a wrong date in the date box, or run out of paper before finishing. So you still glance over the completed form (validation) and hand it back if something is off (retry).

## Example

These use the Anthropic Python SDK 1.x (`pip install anthropic pydantic`, Python 3.10+), credentials via `ant auth login` or `ANTHROPIC_API_KEY`, and `claude-opus-5-5` (current as of late 2026).

### 1. Prompt-only JSON and why it is fragile

```python
import json
import anthropic

client = anthropic.Anthropic()

prompt = """Extract the person's name and age from the text and return JSON
with keys "name" and "age".

Text: Maria, who turned 34 last week, joined the team in March."""

response = client.messages.create(
    model="claude-opus-5-5",
    max_tokens=1500,
    messages=[{"role": "user", "content": prompt}],
)
raw = "".join(b.text for b in response.content if b.type == "text")
print(repr(raw))

try:
    print(json.loads(raw))
except json.JSONDecodeError as err:
    print("Could not parse:", err)
```

Expected output (varies; this is the failure mode you are guarding against):

```text
'```json\n{"name": "Maria", "age": 34}\n```'
Could not parse: Expecting value: line 1 column 1 (char 0)
```

The data is right, but the code fences break `json.loads`. Sometimes it works, sometimes it does not, which is the worst kind of bug.

### 2. Schema-enforced output with a Pydantic model

```python
from typing import Literal, Optional
import anthropic
from pydantic import BaseModel, Field

client = anthropic.Anthropic()

class Contact(BaseModel):
    name: str
    email: Optional[str] = Field(description="Email address, or null if not given")
    company: Optional[str]
    intent: Literal["sales", "support", "partnership", "other"]  # becomes an enum

message = """Hi, I'm Tom Becker from Northwind Logistics. We'd like a quote
for 200 seats of your product. You can reach me at tom.becker@northwind.example."""

response = client.messages.parse(
    model="claude-opus-5-5",
    max_tokens=2000,
    messages=[{"role": "user", "content": f"Extract the contact details:\n\n{message}"}],
    output_format=Contact,  # the SDK turns the model into a JSON schema
)

contact = response.parsed_output  # a validated Contact instance
print(contact)
print(contact.intent, "|", contact.email)
```

Expected output:

```text
name='Tom Becker' email='tom.becker@northwind.example' company='Northwind Logistics' intent='sales'
sales | tom.becker@northwind.example
```

No string parsing, no code fences, and `intent` can only be one of the four allowed values. `Optional` fields let the model return `null` instead of inventing data.

### 3. Production pattern: raw schema, stop-reason checks, business validation and retry

A real-world invoice extractor that checks totals and retries with feedback.

```python
import json
import anthropic

client = anthropic.Anthropic()

INVOICE_SCHEMA = {
    "type": "object",
    "properties": {
        "invoice_number": {"type": "string"},
        "issue_date": {"type": "string", "format": "date"},
        "currency": {"type": "string", "enum": ["EUR", "USD", "GBP"]},
        "line_items": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "description": {"type": "string"},
                    "quantity": {"type": "number"},
                    "unit_price": {"type": "number"},
                },
                "required": ["description", "quantity", "unit_price"],
                "additionalProperties": False,  # required on every object
            },
        },
        "total": {"type": "number"},
    },
    "required": ["invoice_number", "issue_date", "currency", "line_items", "total"],
    "additionalProperties": False,
}

invoice_text = """INVOICE #2026-118   Date: 3 Dec 2026
2 x Keyboard @ 45.00 EUR
1 x Monitor  @ 210.00 EUR
TOTAL: 300.00 EUR"""

def business_errors(data: dict) -> list[str]:
    # The schema guarantees shape; these checks catch wrong content
    errors = []
    computed = round(sum(i["quantity"] * i["unit_price"] for i in data["line_items"]), 2)
    if abs(computed - data["total"]) > 0.01:
        errors.append(f"line items sum to {computed} but total is {data['total']}")
    return errors

def extract(text: str, max_attempts: int = 2) -> dict:
    messages = [{"role": "user", "content": f"Extract this invoice exactly as written:\n\n{text}"}]
    for attempt in range(1, max_attempts + 1):
        response = client.messages.create(
            model="claude-opus-5-5",
            max_tokens=4000,
            output_config={"format": {"type": "json_schema", "schema": INVOICE_SCHEMA}},
            messages=messages,
        )
        if response.stop_reason == "refusal":
            raise RuntimeError("Model declined the request")
        if response.stop_reason == "max_tokens":
            raise RuntimeError("Output was cut off; raise max_tokens")

        raw = next(b.text for b in response.content if b.type == "text")
        data = json.loads(raw)  # safe: output matches the schema
        errors = business_errors(data)
        if not errors:
            return data
        print(f"attempt {attempt}: {errors}")
        # Feed the problem back and ask for a corrected extraction
        messages += [
            {"role": "assistant", "content": raw},
            {"role": "user", "content": "Validation failed: " + "; ".join(errors)
             + ". Re-read the invoice and extract it again. If the document itself is "
               "inconsistent, keep the printed total."},
        ]
    raise ValueError(f"Invoice failed validation: {errors}")

try:
    print(json.dumps(extract(invoice_text), indent=2))
except ValueError as err:
    print("Needs human review ->", err)
```

Expected output (the printed invoice is consistent: 2 × 45 + 210 = 300, so it passes on the first attempt):

```text
{
  "invoice_number": "2026-118",
  "issue_date": "2026-12-03",
  "currency": "EUR",
  "line_items": [
    {"description": "Keyboard", "quantity": 2, "unit_price": 45.0},
    {"description": "Monitor", "quantity": 1, "unit_price": 210.0}
  ],
  "total": 300.0
}
```

Change the total in `invoice_text` to `310.00 EUR` and the validation catches the mismatch. Because the instructions say to keep the printed total, the retry will also fail validation, and the function raises so the invoice goes to a human:

```text
attempt 1: ['line items sum to 300.0 but total is 310.0']
attempt 2: ['line items sum to 300.0 but total is 310.0']
Needs human review -> Invoice failed validation: ['line items sum to 300.0 but total is 310.0']
```

That is the right outcome: the schema guaranteed the shape, your code caught a real-world inconsistency, and nothing wrong reached the database.

## Pitfalls

- **Relying on "return JSON" in the prompt for production.** It works most of the time, which is exactly why failures surprise you. Use structured outputs for anything code parses.
- **Using prefill to force JSON on current models.** Prefilling the assistant turn returns a 400 error on Claude 4.6 and later models. Use `output_config.format` or tools.
- **Forgetting `"additionalProperties": false`.** It is required on every object in the schema; unsupported schema features return a 400 with details.
- **Required fields for data that may not exist.** The model will fill a required field somehow. Make such fields nullable and say "use null when not stated".
- **Ignoring `stop_reason`.** A `max_tokens` or `refusal` stop can yield output that does not match the schema. Check it before parsing.
- **Treating valid JSON as correct data.** Validate business rules (sums, date ranges, IDs that must exist) in code, and route failures to a retry or a human.
- **Case-sensitive enum comparisons.** Capitalisation of enum values is not strictly guaranteed; normalise before comparing and avoid enum values that differ only in case.
- **Overly complex schemas.** Deep nesting and many optional or union-typed fields can hit complexity limits. Flatten, make fields required, or split into several requests.

> **Note:** A schema guarantees the shape of the answer, not that the answer is true. Always check `stop_reason` and validate the content.

## Revision questions

<details>
<summary>What does constrained decoding do, and what does it guarantee?</summary>

It restricts which tokens the model may generate so the output always follows a grammar compiled from your JSON schema. It guarantees well-formed JSON with the right fields and types, except in documented cases such as refusals or hitting `max_tokens`. It does not guarantee the values are correct.

</details>

<details>
<summary>When would you use strict tool use instead of JSON outputs?</summary>

When the structured data is the input to an action the model decides to take, such as calling `create_ticket` or `search_flights`. Strict tool use guarantees the tool's arguments match its input schema. JSON outputs are for the shape of the model's own response.

</details>

<details>
<summary>Why is prefilling "{" no longer the recommended way to get JSON from Claude?</summary>

Current Claude models (4.6 and later) reject requests that end with a prefilled assistant message with a 400 error, and prefill is incompatible with structured outputs. Structured outputs give a stronger guarantee anyway.

</details>

<details>
<summary>What would happen if your schema made "phone_number" required and the text contained no phone number?</summary>

The model must output something in that field, so it may invent a plausible number or put a placeholder string. Make the field nullable and instruct the model to use null when the value is not stated.

</details>

<details>
<summary>Name two reasons valid, schema-matching JSON can still be wrong.</summary>

The model can misread or hallucinate values (a wrong date, an invented ID), and the source itself can be inconsistent (line items not summing to the total). Business-rule validation in code catches these.

</details>

<details>
<summary>Practical task: design a schema for classifying a product review.</summary>

An object with `sentiment` (enum: positive, negative, mixed, neutral), `topics` (array of enum values such as price, quality, delivery, support, other), `mentions_competitor` (boolean), `summary` (string) and `explanation` (short string), all required, with `"additionalProperties": false`. Validate in code that `topics` is not empty when sentiment is not neutral.

</details>

## Related

- [[prompt-engineering]]
- [[few-shot-examples]]
- [[tool-use]]
- [[prompt-chaining]]
- [[messages-api-basics]]
- [[python/dataclasses-typing]]
