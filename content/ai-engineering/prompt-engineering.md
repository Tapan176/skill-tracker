---
title: "Prompt engineering"
summary: "Writing prompts that get reliable results: be clear and specific, give context and motivation, show examples, structure with XML tags, let the model reason, and iterate against test cases."
parent: null
order: 20
level: beginner
tags: [prompting]
updated: 2026-12-09
sources:
  - https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/overview
  - https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices
  - https://platform.claude.com/docs/en/test-and-evaluate/develop-tests
  - https://platform.claude.com/docs/en/build-with-claude/structured-outputs
---

## TL;DR

**Prompt engineering** is the practice of designing the input to a language model so it reliably produces the output you need. The core techniques are: be clear and specific, explain the context and why, show examples, separate the parts of the prompt with tags, let the model reason before answering, and ask for a precise output format. Most importantly, treat a prompt like code: define success first, test it on real cases and iterate.

## Explained simply

### The problem, before any jargon

A language model like Claude only knows two things when it answers you: what it learned in training, and the text you sent it in this request. It has never seen your company, your customers, your style guide or the reason you are asking. When your request leaves a gap, the model does not stop and complain. It fills the gap with the most generic, most likely guess.

That is why the same model can give a brilliant answer to one person and a bland, wrong-shaped answer to another. The difference is usually not the model. It is what was written in the request. **Prompt engineering** is the practice of writing that request so the model reliably produces what you need, and then checking that it really does.

### The picture to keep in your head

Think of hiring a very talented freelancer you will never speak to. You send them one written **brief**, they do the work and send it back. They cannot ask questions, and they will not remember you next time.

- The brief is the **prompt**: everything the model sees in a request.
- The part of the brief that sets standing rules for the whole job ("you are writing for our support team, always be polite") is the **system prompt**. The specific job is a **user message**. Earlier back-and-forth, if any, is included as previous **messages**, each with a **role** of `user` or `assistant`.
- Telling the freelancer *why* a rule exists ("no abbreviations, because a speech engine reads this aloud") is **giving context and motivation**. With the reason, they can handle cases you never listed.
- Attaching two samples of work you liked is **few-shot prompting**: showing 3 to 5 input and output examples instead of describing everything in words.
- Putting the reference material in clearly labelled folders ("documents", "instructions", "the customer's message") is **structuring with XML tags**, such as `<message>...</message>`, so the model never confuses your instructions with the text it should work on.
- Saying "think it through before giving the final answer" is **letting the model reason**.
- Saying "deliver an SVG and a PNG" is **specifying the output format**.

The analogy breaks in one useful way: unlike a freelancer, you can run the same brief fifty times in a minute. So you do not have to guess whether a brief is good. You can test it.

### Step by step: building a ticket classifier

Goal: sort customer messages into one of five categories: `billing`, `bug`, `feature_request`, `account_access`, `other`.

1. **Define success first.** "Works well" is not testable. Write: "matches the human label on every test case, answers with the category name only, in lowercase."
2. **Collect test cases**, including an awkward one:

| Message | Correct label |
| --- | --- |
| I was charged twice this month, please refund one. | billing |
| The export button does nothing when I click it. | bug |
| Could you add a dark mode? | feature_request |
| My 2FA codes stopped working after I changed phones. | account_access |
| Your app crashed and I want my money back for this month. | billing |

The last one is deliberately ambiguous: it mentions a crash (bug) and a refund (billing).

3. **Write a first prompt**: list the five categories, wrap the customer text in `<message>` tags, and say "respond with the category name only, in lowercase."
4. **Run it on all five cases**, not just one. Result: 4 of 5 pass. The crash-and-refund message comes back as `bug`.
5. **Read the failure and change one thing.** The model did not know which concern wins. Add a rule with the reasoning built in: "Charges, refunds and invoices are billing, even if the user is angry about a bug."
6. **Re-run all five.** Result: 5 of 5. Because only one thing changed, you know that rule fixed it, and you can see that nothing else broke.
7. **Save the prompt in version control** with its test cases, so the next change is tested the same way.

This loop (define success, test, change one thing, re-test) is a small **evaluation**, or **eval**: a repeatable test of a prompt against known answers.

### Why positive instructions and reasons work

A prohibition only says what to avoid. "Don't use bullet points" leaves the model guessing what to produce instead. "Write in flowing paragraphs" tells it. When a rule really is a "never", add the reason. A bare "never use abbreviations" might still let "km" or "TGV" through, because the model did not know those counted. "This is read aloud by a text-to-speech voice that mispronounces abbreviations and units" lets it spell out both on its own.

Shouting does not help with current models. ALL CAPS and "CRITICAL!!!" were common with older models, but today's models follow instructions closely, and aggressive wording can make them over-apply a rule. Calm, specific sentences work better.

### A good order for a longer prompt

Not every prompt needs every part. A quick question needs one sentence. For a production task, this order works well:

1. Who the model is acting as and who the output is for.
2. Long reference documents, wrapped in tags, near the top.
3. The task and steps.
4. Rules, each with its reason.
5. Examples.
6. The exact output format.
7. The specific input or question, last.

A handy check from Anthropic's docs: imagine giving the prompt to a smart colleague who knows nothing about the project. If they would need to ask questions, the model needs those answers written down too.

### When you will meet this

- The model answers with a generic or wrong-shaped result: look for missing context (audience, purpose, definitions, the current date).
- A rule gets followed too literally or too narrowly: add the reason behind it.
- Output is sometimes not valid JSON for your code: specify the format exactly, then use schema-enforced structured output.
- You fixed one case and another broke: you did not have a test set, or changed several things at once.
- You switch to a newer model: re-run your test cases, because prompts tuned for older models can overshoot.
- Before fine-tuning or swapping models: try a better prompt first; it is the cheapest lever you have.

## Core idea

### What a prompt is

A **prompt** is everything the model sees in a request. In an API call that usually includes:

- a **system prompt**: standing instructions for the whole conversation (role, rules, tone);
- one or more **messages** with a **role** of `user` or `assistant`, which hold the conversation so far;
- optional **tools** the model can call, and documents or images.

The model has no other knowledge of your situation. Whatever is not in the prompt (or in its training) does not exist for it. Most "the model is dumb" problems are really "the prompt left something out" problems.

### Why prompting still matters with smart models

Modern models are good at guessing intent, but guessing is the problem: when a prompt is ambiguous, the model fills the gap with the most generic plausible answer. Good prompts remove ambiguity. Anthropic's docs suggest a useful test: imagine handing your prompt to a smart colleague who knows nothing about the project. If they would need to ask questions, the model needs those answers too.

Prompting is also the cheapest lever you have. Before fine-tuning, switching models or building complex pipelines, a better prompt often fixes the issue in minutes.

### The core techniques

| Technique | What it means | Child topic |
| --- | --- | --- |
| **Be clear and direct** | State the task, audience, constraints and success criteria explicitly | [[prompt-structure]] |
| **Give context and motivation** | Explain why a rule exists so the model can generalise it | [[prompt-structure]] |
| **Use XML tags** | Wrap instructions, documents, examples and inputs in labelled tags | [[prompt-structure]] |
| **Show examples (few-shot)** | Provide 3 to 5 input and output pairs | [[few-shot-examples]] |
| **Let it think** | Use the model's thinking or ask for reasoning before the answer | [[chain-of-thought]] |
| **Specify the output format** | Describe or enforce a format, such as a JSON schema | [[structured-output]] |
| **Set a role and rules** | Use the system prompt for persona, tone and guardrails | [[system-prompts]] |
| **Break big tasks up** | Chain several focused prompts; handle long documents carefully | [[prompt-chaining]] |

### Positive instructions beat prohibitions

Tell the model what to do rather than only what not to do. "Write in flowing paragraphs" works better than "don't use bullet points", because a prohibition says what to avoid but not what to produce. When a rule really is a prohibition, add the reason: "Never use ellipses, because this text is read aloud by a speech engine that cannot pronounce them." The model can then apply the spirit of the rule to cases you did not list.

### The prompt development loop

Prompt engineering is empirical. You cannot tell how good a prompt is by reading it; you have to run it.

```mermaid
flowchart TD
  A["Define success criteria"] --> B["Collect test cases, including edge cases"]
  B --> C["Write a first prompt"]
  C --> D["Run on all test cases"]
  D --> E{"Meets criteria?"}
  E -->|no| F["Read failures, change one thing"]
  F --> D
  E -->|yes| G["Ship and keep monitoring"]
```

1. **Define success criteria** that are specific and measurable: "classifies support tickets into 5 categories with at least 95% agreement with human labels", not "works well".
2. **Collect test cases**: real inputs, including awkward ones (empty input, very long input, another language, ambiguous cases).
3. **Write a first prompt** using the techniques above.
4. **Run it on every test case**, not just the one you were looking at.
5. **Change one thing at a time** and re-run, so you know what helped. Keep the prompts in version control.

This is a lightweight form of an **evaluation** (eval); see [[evals]] for the full practice.

### Prompting vs other levers

| Problem | Try first | Then consider |
| --- | --- | --- |
| Wrong format | Clearer format instructions, examples | Structured outputs (schema-enforced JSON) |
| Missing knowledge | Put the documents in the prompt | Retrieval (RAG), tools such as search |
| Inconsistent behaviour | Examples, explicit rules with reasons | Evals to measure, splitting into steps |
| Weak reasoning on hard tasks | Let the model think, raise effort | A more capable model |
| Task too big for one prompt | Prompt chaining | Agents with tools |

### Anatomy of a good prompt

A well-structured prompt for a one-off task often follows this order:

1. Role or context (who the model is acting as, who the output is for).
2. Long reference material, wrapped in tags (documents go near the top).
3. The task and step-by-step instructions.
4. Rules and constraints, with reasons.
5. Examples.
6. Output format.
7. The specific input or question last.

```mermaid
flowchart TB
  R["Role and audience"] --> D["Documents in tags"]
  D --> T["Task and steps"]
  T --> C["Rules with reasons"]
  C --> E["Examples"]
  E --> F["Output format"]
  F --> Q["The input or question"]
```

Not every prompt needs every part. A quick question needs one sentence. A production classifier needs most of them.

## Example

All examples use the Anthropic Python SDK 1.x (`pip install anthropic`, Python 3.10+) with credentials from `ant auth login` or `ANTHROPIC_API_KEY`. `claude-opus-5-5` is a current model ID as of late 2026.

### 1. From vague to clear

```python
import anthropic

client = anthropic.Anthropic()

def ask(prompt: str) -> str:
    response = client.messages.create(
        model="claude-opus-5-5",
        max_tokens=2000,
        messages=[{"role": "user", "content": prompt}],
    )
    # Keep only text blocks; current models may also return thinking blocks
    return "".join(b.text for b in response.content if b.type == "text")

vague = "Write a description of our app."

clear = """Write a product description for the App Store listing of "Pantry",
an iPhone app that tracks food in your fridge and reminds you before it expires.

Audience: busy parents who waste food and feel bad about it.
Length: exactly 2 short paragraphs, under 80 words total.
Tone: warm and practical, no exclamation marks, no emojis.
Must mention: barcode scanning and expiry reminders.
Output only the description, with no title or preamble."""

print("VAGUE:\n", ask(vague))
print("\nCLEAR:\n", ask(clear))
```

Expected output (wording will vary):

```text
VAGUE:
 I'd be happy to help! Could you tell me a bit about your app, such as what it does and who it's for? ...

CLEAR:
 Pantry keeps track of what's in your fridge so you don't have to. Scan a barcode when you unpack the shopping and the app records the item and its expiry date.

Before anything goes off, Pantry sends a gentle reminder, so dinner plans use what you already have and less food ends up in the bin.
```

The vague prompt forces the model to ask or invent. The clear prompt removes every guess.

### 2. Context and motivation generalise better than bare rules

```python
import anthropic

client = anthropic.Anthropic()

def ask(system: str, user: str) -> str:
    response = client.messages.create(
        model="claude-opus-5-5",
        max_tokens=2000,
        system=system,  # standing instructions for the whole conversation
        messages=[{"role": "user", "content": user}],
    )
    return "".join(b.text for b in response.content if b.type == "text")

bare_rule = "Never use abbreviations."

with_reason = (
    "Your answers are read aloud by a text-to-speech voice for visually impaired "
    "users. The voice mispronounces abbreviations, symbols and units, so write "
    "everything out as it should be spoken."
)

question = "How far is it from Paris to Lyon and how long does the TGV take?"

print("BARE RULE:\n", ask(bare_rule, question))
print("\nWITH REASON:\n", ask(with_reason, question))
```

Expected output (wording will vary):

```text
BARE RULE:
 Paris to Lyon is about 465 km by road. The TGV takes around 2 hours.

WITH REASON:
 Paris to Lyon is about four hundred and sixty-five kilometres by road. The high-speed train takes around two hours.
```

The bare rule was followed literally (no "e.g."), yet "km" and "TGV" slipped through because the model did not know they were a problem. With the reason, it also spelled out units and expanded the acronym.

### 3. A small evaluation loop for a classifier

A real-world habit: test a prompt on several labelled cases before trusting it.

```python
import anthropic

client = anthropic.Anthropic()

PROMPT = """Classify the customer message into exactly one category:
billing, bug, feature_request, account_access, other.

Rules:
- "Can't log in", password resets and 2FA problems are account_access.
- Charges, refunds and invoices are billing, even if the user is angry about a bug.
- Respond with the category name only, in lowercase.

<message>
{message}
</message>"""

test_cases = [
    ("I was charged twice this month, please refund one.", "billing"),
    ("The export button does nothing when I click it.", "bug"),
    ("Could you add a dark mode?", "feature_request"),
    ("My 2FA codes stopped working after I changed phones.", "account_access"),
    ("Your app crashed and I want my money back for this month.", "billing"),
]

passed = 0
for message, expected in test_cases:
    response = client.messages.create(
        model="claude-opus-5-5",
        max_tokens=1000,
        output_config={"effort": "low"},  # simple task: less thinking, lower cost
        messages=[{"role": "user", "content": PROMPT.format(message=message)}],
    )
    got = "".join(b.text for b in response.content if b.type == "text").strip()
    ok = got == expected
    passed += ok
    print(f"{'PASS' if ok else 'FAIL'}  expected={expected:16} got={got}")

print(f"\n{passed}/{len(test_cases)} passed")
```

Expected output (a well-written prompt should pass all five; an earlier draft without the billing rule typically failed the last case):

```text
PASS  expected=billing          got=billing
PASS  expected=bug              got=bug
PASS  expected=feature_request  got=feature_request
PASS  expected=account_access   got=account_access
PASS  expected=billing          got=billing

5/5 passed
```

The last test case exists because it is ambiguous (a crash and a refund). The explicit rule "billing, even if the user is angry about a bug" was added after seeing that failure. That is the prompt development loop in miniature.

## Pitfalls

- **Judging a prompt by one output.** One good answer proves little. Run a set of realistic test cases, including edge cases, every time you change the prompt.
- **Leaving out context you take for granted.** The audience, the purpose, the definitions of your categories, the current date: if it matters, write it down.
- **Only saying what not to do.** Prohibitions without an alternative leave the model guessing. Say what to do instead, and why.
- **Shouting.** ALL CAPS and "CRITICAL!!!" were common with older models. Current models follow instructions closely, so aggressive wording can cause over-application. Use calm, specific language.
- **Changing many things at once.** If you rewrite the whole prompt and results improve, you do not know which change mattered. Change one thing per iteration.
- **Fixing everything in one giant prompt.** When a prompt keeps growing special cases, consider splitting the task into steps or adding examples instead.
- **Ignoring the output format until the end.** If code will parse the output, design the format first, and prefer schema-enforced structured output over hoping for valid JSON.
- **Copying prompts written for older models unchanged.** Techniques such as assistant prefill are not supported on current Claude models, and heavy-handed instructions tuned for older models can now overshoot. Re-test when you change models.

> **Note:** A prompt is code. Give it success criteria, test cases and version control, and change it one step at a time.

## Revision questions

<details>
<summary>What does "prompt" mean in an API call, and what parts can it have?</summary>

Everything the model sees in the request: an optional system prompt with standing instructions, the list of user and assistant messages, any documents or images, and any tool definitions. The model knows nothing about your situation beyond this and its training.

</details>

<details>
<summary>Why is "explain why" often better than adding another rule?</summary>

A reason lets the model generalise the rule to cases you did not list. "Text is read aloud, so write out abbreviations" also leads it to spell out units and symbols, while a bare "no abbreviations" might be applied too narrowly.

</details>

<details>
<summary>Describe the prompt development loop.</summary>

Define measurable success criteria, collect realistic test cases including edge cases, write a prompt, run it on all cases, study the failures, change one thing, and re-run until the criteria are met. Keep monitoring after shipping.

</details>

<details>
<summary>What would happen if you tuned a prompt on a single example until it was perfect?</summary>

You would likely overfit: the prompt works for that one input but fails on others you never tested. You also would not notice regressions caused by your changes. Always test on a varied set.

</details>

<details>
<summary>Your prompt's output is parsed by code and sometimes is not valid JSON. What are your options, in order?</summary>

Clarify the format with an exact example, then use schema-enforced structured outputs so the response must match a JSON schema, and validate in code with a retry on failure as a safety net.

</details>

<details>
<summary>Practical task: improve the prompt "Summarise this meeting transcript."</summary>

For example: "Summarise the transcript in `<transcript>` tags for team members who missed the meeting. Start with decisions made, then action items as 'owner: task (due date)', then open questions. Under 200 words. If no owner or date was stated, write 'unassigned' or 'no date'. Do not include small talk."

</details>

## Related

- [[prompt-structure]]
- [[few-shot-examples]]
- [[chain-of-thought]]
- [[structured-output]]
- [[system-prompts]]
- [[evals]]
