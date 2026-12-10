---
title: "Examples and few-shot prompting"
summary: "Showing the model input and output examples (few-shot prompting): why it works, how many to use, choosing relevant and diverse examples, wrapping them in tags, and avoiding the model copying their quirks."
parent: prompt-engineering
order: 20
level: beginner
tags: [prompting]
updated: 2026-12-09
sources:
  - https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices
  - https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/overview
---

## TL;DR

**Few-shot prompting** means including a handful of worked examples (an input and the exact output you want) in the prompt. Examples are one of the most reliable ways to control format, tone and edge-case handling, because the model imitates them. Use about 3 to 5 examples that are relevant to the real task, diverse enough to cover tricky cases, and clearly wrapped in `<example>` tags, and watch out for the model copying accidental patterns.

## Explained simply

### The problem, before any jargon

You ask a language model: "Label this support ticket with an urgency." It answers, but in its own style, with its own idea of what "urgent" means. You wanted a single word, `P1`, `P2` or `P3`, and you wanted "the page is slow" to count as low priority. Writing a longer and longer rulebook helps a little, but rules are hard to word exactly, and a model reading them still has to guess where the lines fall.

There is an easier way: show it. Put a few finished examples in the prompt, each one an input and the exact output you want, and then give it the real input. The model notices the pattern and continues it. This is **few-shot prompting**. The word **shot** just means "example". Nothing is trained and nothing is saved: the model's internal numbers (its **weights**) do not change. The examples only exist in this one request, and the model picks up the pattern from them while it reads. That is called **in-context learning**.

### The picture to keep in your head

Imagine training a new colleague to sort expense receipts into categories. You could hand over a two-page policy. Or you could sit next to them, sort five receipts out loud ("this one is travel, this one is meals, and this taxi at 3am to the airport is still travel, not other"), and then hand over the pile. Most people learn faster from the five demonstrations.

Map it onto the real terms:

- You, writing the prompt, are the trainer. The **instructions** are the policy.
- Each demonstration is an **example**: one input and its correct output.
- **Zero-shot** means policy only, no demonstrations. **One-shot** means one demonstration. **Few-shot** (also called **multishot**) means several.
- The new colleague is the model. They copy what is *consistent* across your demonstrations, including things you did not mean to teach.

Where it breaks: a human colleague would ask "why are all these from the same coffee chain?". The model will not ask. It will just quietly decide that coffee-chain receipts are a category.

### Step by step: teaching one edge case

Task: label tickets P1 (customers cannot pay or log in), P2 (a feature is broken but there is a workaround) or P3 (cosmetic, questions, slowness without errors). Without examples, a model often marks "the page is slow" as urgent. Here is the fix, by hand.

1. Write the instructions: the three labels and "answer with the label only".
2. Add one example per label, wrapped in tags so the model can tell examples from the real input:

```xml
<examples>
  <example>
    <ticket>Checkout returns error 500 for every card payment.</ticket>
    <label>P1</label>
  </example>
  <example>
    <ticket>The reports page is slow today, takes 20s but it loads.</ticket>
    <label>P3</label>
  </example>
  <example>
    <ticket>Bulk import fails, but adding items one by one works.</ticket>
    <label>P2</label>
  </example>
</examples>
```

3. After the examples, put the real input in its own tag: `<ticket>Search is super slow but results do appear eventually.</ticket>`
4. The model sees that "slow but it loads" was labelled `P3` in the examples, so it answers `P3`.

The "reports page is slow" example did more than a paragraph of definitions could: it marked the exact boundary between P2 and P3 for slowness. That is the strength of examples. They show things that are awkward to describe: house style, the right level of detail, field order in JSON, how to label an ambiguous case.

### What makes a good example set

Three qualities:

- **Relevant**: the examples look like the real inputs, in length, language, messiness and topic. Clean, short, invented examples teach little about long, messy real messages.
- **Diverse**: they cover different categories, phrasings and edge cases, so the model learns the rule instead of a surface pattern.
- **Clearly structured**: each wrapped in `<example>` tags, the whole set in `<examples>`. Without tags, the model may treat an example as the real input, or continue it.

How many? Three to five is a good default. One example tends to be copied too literally. More than about five mainly helps when there are many categories or edge cases. Every example costs input tokens on every request, so add one because a test case failed, not by reflex.

### The main risk: copying accidents

Whatever is the same across all your examples becomes a "rule" in the model's eyes.

- All examples are two sentences long: the model writes two sentences.
- Four of five examples are labelled "positive": answers lean towards "positive".
- Every example contains a person's name: the model invents a name when there is none.
- All examples are about shoes: other products get handled awkwardly.

The fixes are simple. Vary length, wording, topic and labels. Balance the categories. Include at least one example whose right answer is "none", "unknown" or "not applicable" (otherwise the model invents a value, such as a meeting time for an email that mentions no meeting). And say out loud what should not be copied: "The examples show the format; their content is unrelated to the real input." Also check that examples obey your own rules: if the rule says "under 20 words" and an example has 35, the example usually wins.

### Where examples go

- Put the instructions first, then `<examples>`, then the real input in its own tag.
- In an application, keep stable examples in the system prompt so they do not change between requests. That also lets prompt caching reuse them cheaply.
- Examples can also be faked as earlier chat turns (a user message, then an assistant reply), but tagged examples in one message are clearer and cannot be confused with real conversation history.
- You can show a short worked reasoning before the answer, and the model will follow that style. With models that have built-in thinking, high-level guidance ("check the date first, then the amount") usually beats a rigid scripted chain.

### How you will use this

- The output keeps coming back in the wrong format or tone: add two or three examples of the exact format.
- One kind of input is always mislabelled: add an example of that exact case with the right label.
- The model invents values when the text has none: add an example where the field is `null`.
- The model repeats details from your examples: diversify them and add the "do not copy the content" sentence.
- Keep your evaluation cases separate from the examples in the prompt, or your scores will look better than reality. See [[evals]].

## Core idea

### Zero-shot, one-shot, few-shot

| Term | What the prompt contains | Good for |
| --- | --- | --- |
| **Zero-shot** | Instructions only, no examples | Simple, common tasks where the default format is fine |
| **One-shot** | Instructions plus one example | Showing a format quickly |
| **Few-shot** (or **multishot**) | Instructions plus several examples | Consistent format and tone, tricky categories, edge cases |

The word **shot** just means "example". The examples live in the prompt; the model's weights do not change. This is sometimes called **in-context learning**: the model picks up the pattern from what it sees in the context window for this one request.

### Why examples work so well

Instructions describe what you want; examples *show* it. Many requirements are easier to show than to describe: a house style, the right level of detail, how to label an ambiguous case, the exact JSON field order. A model generating text is very sensitive to the patterns in its context, so a few consistent examples pull its output strongly towards the same shape.

Examples also resolve ambiguity in your instructions. If your rule says "mark urgent tickets" and one example shows that "site is slow" is *not* urgent but "checkout is down" *is*, the model learns your threshold far better than from a paragraph of definitions.

### The three qualities of good examples

Anthropic's guidance asks for examples that are:

- **Relevant**: they look like the real inputs the prompt will see, in length, language, messiness and domain.
- **Diverse**: they cover different categories, edge cases and phrasings, so the model learns the rule rather than a surface pattern.
- **Clearly structured**: each wrapped in `<example>` tags (and the set in `<examples>`) so the model can tell examples apart from instructions and from the real input.

### How many examples?

Three to five is a good default. One example tends to be copied too literally; more than about five helps mostly when there are many categories or many edge cases. Every example costs input tokens on every request, so add examples because a test case failed, not by reflex.

### Overfitting to examples

The model copies *everything* consistent across your examples, including things you did not intend. This is the main risk of few-shot prompting.

| Accidental pattern in examples | What the model learns |
| --- | --- |
| All examples are exactly 2 sentences | Always write 2 sentences |
| All examples start with "Great question!" | Start with "Great question!" |
| 4 of 5 examples are labelled "positive" | Lean towards "positive" |
| Every example has a name in it | Invent a name when none exists |
| All examples are about shoes | Treat other products awkwardly |

Fixes: vary length, wording, topics and labels; balance the categories; include at least one example where the right answer is "none", "unknown" or "not applicable"; and tell the model explicitly what should *not* be copied ("the examples show the format; the content will differ").

```mermaid
flowchart TD
  A["Write instructions"] --> B["Run on test cases"]
  B --> C{"Failures?"}
  C -->|format drift| D["Add example showing exact format"]
  C -->|wrong label on edge case| E["Add example of that edge case"]
  C -->|copies example content| F["Diversify examples, say what not to copy"]
  D --> B
  E --> B
  F --> B
  C -->|none| G["Done"]
```

### Examples and thinking

You can also include examples of *reasoning*, not just answers: show a short worked reasoning followed by the answer. The model will follow a similar reasoning style. With models that have built-in thinking, prefer giving high-level guidance ("check the date first, then the amount") over long scripted reasoning; the model's own thinking is often better than a rigid template.

### Where examples go

In a single prompt, a common layout is: instructions, then `<examples>`, then the real input in its own tag. In an application, put stable examples in the system prompt (or a stable part of the first message) so they do not change between requests; that also lets prompt caching reuse them cheaply.

Another option is to present examples as previous conversation turns (a user message with the input, an assistant message with the output). This works, but tagged examples inside one message are clearer and easier to maintain, and they never get confused with real conversation history.

```mermaid
flowchart LR
  I["Instructions"] --> X["examples block with 3 to 5 example tags"]
  X --> N["Real input in its own tag"]
  N --> M["Model imitates the pattern"]
  M --> O["Output in the same format"]
```

## Example

These use the Anthropic Python SDK 1.x (`pip install anthropic`, Python 3.10+), credentials via `ant auth login` or `ANTHROPIC_API_KEY`, and the model ID `claude-opus-5-5` (current as of late 2026).

### 1. Zero-shot vs few-shot for a house style

You want release notes in a terse house style.

```python
import anthropic

client = anthropic.Anthropic()

def ask(prompt: str) -> str:
    response = client.messages.create(
        model="claude-opus-5-5",
        max_tokens=2000,
        output_config={"effort": "low"},  # short formatting task
        messages=[{"role": "user", "content": prompt}],
    )
    return "".join(b.text for b in response.content if b.type == "text")

change = "Fixed a bug where the CSV export dropped the last row when the file had no trailing newline."

zero_shot = f"Write a release note line for this change:\n{change}"

few_shot = f"""Write one release note line for the change in <change> tags,
matching the style of the examples exactly.

<examples>
<example>
<change>Added the ability to sort the projects list by last modified date.</change>
<note>New: sort projects by last modified.</note>
</example>
<example>
<change>Login no longer fails when the email address contains uppercase letters.</change>
<note>Fix: login with uppercase emails.</note>
</example>
<example>
<change>The dashboard loads about 40% faster for accounts with many projects.</change>
<note>Faster: dashboard load for large accounts.</note>
</example>
</examples>

<change>{change}</change>
Respond with the <note> line only."""

print("ZERO-SHOT:", ask(zero_shot))
print("FEW-SHOT: ", ask(few_shot))
```

Expected output (wording will vary):

```text
ZERO-SHOT: **Bug Fix:** Resolved an issue where CSV exports would omit the final row if the source file lacked a trailing newline character.
FEW-SHOT:  <note>Fix: CSV export missing last row.</note>
```

Three examples conveyed the prefix convention, the length and the tone better than any description would.

### 2. Teaching an edge case with a targeted example

Classifying support tickets by urgency. Without an example, "slow" pages tend to be marked urgent.

```python
import anthropic

client = anthropic.Anthropic()

SYSTEM = """You label support tickets with urgency: P1, P2 or P3.
P1 = customers cannot pay or log in, or data is lost. P2 = a feature is broken
but there is a workaround. P3 = cosmetic issues, questions, slowness without errors.
Answer with the label only."""

EXAMPLES = """<examples>
<example>
<ticket>Checkout returns error 500 for every card payment since 10:00.</ticket>
<label>P1</label>
</example>
<example>
<ticket>The reports page is really slow today, takes ~20s but it loads.</ticket>
<label>P3</label>
</example>
<example>
<ticket>Bulk import fails, but adding items one by one still works.</ticket>
<label>P2</label>
</example>
<example>
<ticket>How do I change the colour of my profile banner?</ticket>
<label>P3</label>
</example>
</examples>"""

tickets = [
    "Search is super slow this morning but results do appear eventually.",
    "Nobody on our team can log in, SSO says invalid response.",
    "PDF export crashes, though CSV export works fine for now.",
]

for t in tickets:
    response = client.messages.create(
        model="claude-opus-5-5",
        max_tokens=1000,
        output_config={"effort": "low"},
        system=SYSTEM + "\n\n" + EXAMPLES,  # stable instructions + examples: cacheable
        messages=[{"role": "user", "content": f"<ticket>{t}</ticket>"}],
    )
    label = "".join(b.text for b in response.content if b.type == "text").strip()
    print(f"{label}  {t}")
```

Expected output:

```text
P3  Search is super slow this morning but results do appear eventually.
P1  Nobody on our team can log in, SSO says invalid response.
P2  PDF export crashes, though CSV export works fine for now.
```

The "reports page is slow but loads" example anchors the line between P2 and P3 for slowness, which a definition alone often fails to do. Note the examples are balanced across all three labels.

### 3. Avoiding overfitting: diverse examples including "nothing to extract"

A real-world extraction task: pull meeting requests out of emails. A first version with three similar examples started inventing meeting times for emails that had none.

```python
import json
import anthropic

client = anthropic.Anthropic()

PROMPT = """Extract any meeting request from the email in <email> tags.
Return JSON with keys "has_meeting" (true/false), "date" (YYYY-MM-DD or null),
"time" (HH:MM 24h or null), "topic" (short string or null).
The examples show the format and edge cases; their content is unrelated to the real email.
Return only the JSON object.

<examples>
<example>
<email>Can we sync on the Q1 budget on 2026-01-14 at 3pm?</email>
<json>{{"has_meeting": true, "date": "2026-01-14", "time": "15:00", "topic": "Q1 budget"}}</json>
</example>
<example>
<email>Thanks for the slides, they look great. No changes from my side.</email>
<json>{{"has_meeting": false, "date": null, "time": null, "topic": null}}</json>
</example>
<example>
<email>Let's grab 30 min next week to talk hiring. Any day works for me.</email>
<json>{{"has_meeting": true, "date": null, "time": null, "topic": "hiring"}}</json>
</example>
<example>
<email>Rescheduling: the vendor demo moves to 09:30 on 2026-02-03.</email>
<json>{{"has_meeting": true, "date": "2026-02-03", "time": "09:30", "topic": "vendor demo"}}</json>
</example>
</examples>

<email>{email}</email>"""

emails = [
    "Could we do a quick call about the API migration on 2026-12-10, 11am?",
    "FYI the invoice is attached. Have a nice weekend!",
    "We should talk about the offsite at some point.",
]

for email in emails:
    response = client.messages.create(
        model="claude-opus-5-5",
        max_tokens=1500,
        output_config={"effort": "low"},
        messages=[{"role": "user", "content": PROMPT.format(email=email)}],
    )
    raw = "".join(b.text for b in response.content if b.type == "text").strip()
    print(json.loads(raw))  # fails loudly if the output is not valid JSON
```

Expected output:

```text
{'has_meeting': True, 'date': '2026-12-10', 'time': '11:00', 'topic': 'API migration'}
{'has_meeting': False, 'date': None, 'time': None, 'topic': None}
{'has_meeting': True, 'date': None, 'time': None, 'topic': 'offsite'}
```

What makes these examples robust: a "no meeting" case, a "meeting without a date" case, different time formats (3pm, 09:30) and a sentence saying the example content is unrelated. The doubled braces `{{ }}` are only there because the prompt is a Python format string. For guaranteed-valid JSON in production, combine examples with schema-enforced output from [[structured-output]].

## Pitfalls

- **Examples that do not look like real inputs.** Clean, short, invented examples teach the model little about long, messy real messages. Draw examples from real data (anonymised).
- **All examples share a surface feature.** Same length, same opening phrase, same topic: the model copies it. Vary everything except the thing you want copied.
- **Unbalanced labels.** If most examples are one class, predictions drift towards it. Balance the classes or at least cover each one.
- **No "empty" or "unknown" example.** Without one, the model tends to always find something, inventing values. Show the correct output when nothing applies.
- **Examples contradicting instructions.** If the rule says "under 20 words" and an example has 35, the example usually wins. Check examples against your own rules.
- **Using test cases as examples.** If the same items are both in the prompt and in your evaluation set, your scores will look better than reality. Keep them separate.
- **Too many examples by default.** Each one costs tokens on every request and can crowd out instructions. Add examples to fix observed failures.
- **Unmarked examples.** Without `<example>` tags, the model may treat an example as the real input, or continue it. Always wrap them.

> **Note:** The model copies whatever is consistent across your examples. Make the thing you want copied the only thing they have in common.

## Revision questions

<details>
<summary>What is few-shot prompting, and does it change the model's weights?</summary>

It is including several worked input and output examples in the prompt so the model imitates them. It does not change the weights; the model picks up the pattern from its context for that request only (in-context learning).

</details>

<details>
<summary>What three qualities should good examples have?</summary>

Relevant (they look like real inputs), diverse (they cover different cases and edge cases so the model learns the rule, not a surface pattern) and clearly structured (wrapped in `<example>` tags inside `<examples>` so they are not confused with instructions or the real input).

</details>

<details>
<summary>Why can examples be more effective than detailed instructions?</summary>

Many requirements, such as house style, level of detail and where the boundary between two categories lies, are easier to show than describe, and models strongly imitate the patterns in their context. Examples also resolve ambiguity in written definitions.

</details>

<details>
<summary>What would happen if all your sentiment examples were positive reviews about restaurants?</summary>

The model would likely lean towards "positive" labels and handle non-restaurant reviews less reliably, because it copies consistent patterns. Balance the labels and vary the domains.

</details>

<details>
<summary>Your extraction prompt sometimes invents a phone number when the text has none. How do you fix it with examples?</summary>

Add an example whose input has no phone number and whose output shows the field as null (or "none"), and state in the instructions that missing values must be null. Test again on inputs without phone numbers.

</details>

<details>
<summary>Practical task: design four examples for classifying commit messages into feat, fix, docs and chore.</summary>

Write one example per label with realistic, varied messages, for example "add CSV export to reports" (feat), "handle empty list in average()" (fix), "update README install steps" (docs) and "bump eslint to latest" (chore). Vary length and wording, wrap each in `<example>` tags with `<commit>` and `<label>` subtags, and keep separate test messages for evaluation.

</details>

## Related

- [[prompt-engineering]]
- [[prompt-structure]]
- [[structured-output]]
- [[chain-of-thought]]
- [[evals]]
