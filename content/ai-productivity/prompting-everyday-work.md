---
title: "Prompting for everyday engineering work"
summary: "Every prompt type you will actually use at work: instruction, role, few-shot, chain-of-thought, critique and revise, decomposition and templates, plus how to keep a reusable prompt library. Builder-level depth lives in ai-engineering."
parent: null
order: 20
level: beginner
tags: [prompting, ai-tools, productivity]
updated: 2026-12-09
sources:
  - https://docs.claude.com/en/docs/build-with-claude/prompt-engineering/overview
  - https://academy.claude.com/courses/claude-101
  - https://academy.claude.com/courses/ai-fluency-framework-foundations
  - https://www.promptingguide.ai/
---

## TL;DR

A **prompt** is the text (and files) you give a model. Most weak answers come from missing context, a vague goal or no definition of "done", not from a missing magic phrase. Learn seven prompt types (instruction, role, few-shot, chain-of-thought, critique and revise, decomposition, templates), combine them, and save the ones that work in a personal prompt library. For API-level depth see [[ai-engineering/prompt-engineering]].

## Explained simply

### The problem, before any jargon

You type "my API returns 500, help" into an AI chat and get back a generic list: check your logs, check your database connection, check your environment variables. None of it is wrong, and none of it helps. The model did not fail; it simply had nothing to work with. It cannot see your code, your error, your versions, or what you already tried, so it gave the most common answer to the most common version of your question.

A **prompt** is everything you hand the model: your words plus any files or pasted text. Most disappointing answers come from a prompt that leaves out something the model needed, not from a missing magic phrase. Prompting for everyday work is the habit of briefing the model the way you would brief a person, and knowing a handful of patterns for the situations that come up again and again.

### The picture to keep in your head

Think of the model as a **very fast new contractor** on their first day. They have read an enormous amount and write quickly, but they know nothing about your company and cannot see your screen. Everything they know about your task is what you put in the briefing.

A good briefing has five parts:

- **Goal**: what you want produced ("a fix and a one-line explanation").
- **Context**: what the contractor cannot know (framework, versions, the error, what you tried).
- **Constraints**: what must or must not happen ("keep the function signature", "no new libraries").
- **Format**: the shape of the answer ("numbered list, then a code block").
- **Success check**: how you will judge it ("the fix must handle an empty list").

The seven prompt types are seven ways of briefing that contractor:

1. **Instruction (zero-shot)**: just state the task, with zero examples. The default.
2. **Role**: tell them whose eyes to use ("a skeptical reviewer"). A role changes what they look for; it does not give them knowledge they lack.
3. **Few-shot**: show two to five examples of input and the output you want, then give a new input. They copy the pattern. Best for locking a format or tone.
4. **Chain-of-thought**: ask them to show their working, step by step, before the answer. Helps with logic, debugging and planning. Many current models have a built-in **thinking** mode that does this internally.
5. **Critique and revise**: have a draft checked against a written list of what "good" means (a **rubric**), then fixed.
6. **Decomposition**: hand over the work in stages (plan, then one file, then tests) instead of one giant request.
7. **Template**: a briefing form with blanks like `{diff}` that you reuse.

Two more words you will meet: a **token** is a chunk of text of roughly three quarters of an English word, and the **context window** is how much text the model can consider at once. A **hallucination** is a confident statement that is false, which is why you always check the output.

### Step by step: turning a weak prompt into a strong one

Your Express endpoint `POST /orders` returns 500 errors. Here is how you would build the prompt, part by part.

1. **Start from the weak version**: "my API returns 500, help". Ask yourself which of the five parts are missing. All of them, except a vague goal.
2. **Add context.** Express 5 on Node 22. It fails only when the request body has an empty `items` array. Paste the two-line stack trace: a `TypeError` reading `price` of undefined at `src/orders.js` line 14. Put the trace between clear markers (for example `<trace>` and `</trace>`) so the model can tell your instructions from your data.
3. **Add a role.** "Senior Node.js engineer." This nudges it toward concrete debugging rather than beginner advice.
4. **Make the goal specific.** "Find the most likely cause, give the three checks I should run in order, then propose a minimal fix."
5. **Add constraints.** "Do not suggest a rewrite. Under 200 words."
6. **Set the format.** "Numbered list, then a code block with the patch."
7. **Run it and judge against your success check.** The expected answer names the bug (the code reads `items[0].price` without checking the array is non-empty), lists three checks, and gives a small guard. If the model asks you a question instead, answer it: that is a sign the context was still thin.

The difference between the two prompts is about 80 words, and it turns a generic checklist into a specific diagnosis.

### Why a second pass helps, and how to do it properly

For documents and designs, a single draft is often "fine but incomplete". Critique and revise fixes that in three turns: write the draft, critique it against a rubric that lists only gaps (for example "states the retry limit, states idempotency, lists failure modes"), then rewrite fixing exactly those gaps.

The catch: a model reviewing its own work in the same chat tends to agree with itself. Start a fresh chat for the critique, use a different model, or at least give an explicit rubric so it has something concrete to check.

### Combining the types

Real prompts mix them. A good code-review prompt uses a role (reviewer who assumes the author is competent but busy), constraints (bugs only, not style), a format (a table of file, line, severity, issue, fix), a success check (cite line numbers) and a built-in critique ("if you are less than 70% sure, list it under Questions instead"). Save that as a template and you never write it from scratch again.

### Keeping a prompt library

Treat good prompts like code you want to reuse:

1. When a prompt works, copy it immediately with a note on what input it expects.
2. Replace the specifics with placeholders.
3. Test it on three inputs, including a bad one (empty, huge, or tricky).
4. Write known failures under it ("fails on diffs over 800 lines, split first").
5. Prune once a month.

### How you will use this

- When an answer disappoints, check the five parts before rephrasing: usually context or the success check is missing.
- Need a consistent format (changelog lines, labels, house style)? Show a few examples.
- Debugging, maths or planning? Turn on the thinking mode, or ask for steps you can audit, then verify the final answer yourself.
- Long or multi-part work? Ask for a plan first, approve it, then go stage by stage.
- Anything you do weekly (review a diff, summarise a thread, draft a PR description) deserves a template.
- Ignore folklore like "take a deep breath" or all-caps threats; clear structure does the work.
- Never paste secrets or customer data into a prompt.

## Core idea

### What a prompt is made of

A good everyday prompt has five parts. You rarely need all five, but when an answer disappoints, one of them is usually missing.

| Part | Question it answers | Example |
| --- | --- | --- |
| Goal | What do you want produced? | "Write a migration plan" |
| Context | What does the model not know? | "Postgres 16, 40M rows, no downtime allowed" |
| Constraints | What must or must not happen? | "No new dependencies; keep the public API" |
| Format | What shape should the output take? | "A table, then a 5-step checklist" |
| Success check | How will you judge it? | "Each step must be reversible" |

Terms used below: a **model** is the AI system (for example Claude); a **token** is a chunk of text of roughly three quarters of an English word; the **context window** is the maximum text the model can consider at once; **hallucination** means a confident but false statement. See [[ai-engineering/tokens-context-windows]] for limits.

```mermaid
flowchart LR
  G["Goal"] --> P["Prompt"]
  C["Context"] --> P
  K["Constraints"] --> P
  F["Format"] --> P
  S["Success check"] --> P
  P --> M["Model"]
  M --> O["Output"]
  O --> R{"Meets success check?"}
  R -->|"No"| P
  R -->|"Yes"| D["Done"]
```

### The seven prompt types

#### 1. Instruction (zero-shot)

You state the task directly with no examples. **Zero-shot** means zero examples. It is the default and works well for common tasks.

Weak: "Fix my code." Strong: "This Python function should return the median but fails for even-length lists. Fix it, keep the signature, and explain the bug in one sentence."

Rules: lead with the verb, give the input clearly separated (for instance inside triple quotes or XML-style tags), and say what to do when information is missing ("ask me questions first if anything is unclear").

Use when: the task is common and you can describe it in a few sentences.

#### 2. Role (persona) prompts

You assign a perspective: "Act as a skeptical staff engineer reviewing a pull request." The role changes vocabulary, depth and what the model looks for. It does not add knowledge the model lacks, so a role is a lens, not a credential.

Make roles specific and useful: "security reviewer who assumes the input is hostile" beats "expert". Pair a role with a task and a format.

Use when: you want a particular lens (reviewer, interviewer, explainer for a beginner, devil's advocate).

#### 3. Few-shot (example-based) prompts

You show two to five input and output pairs and then a new input. The model copies the pattern. **One-shot** is one example, **few-shot** several. This is the most reliable way to fix a format or tone. Deeper treatment: [[ai-engineering/few-shot-examples]].

```text
Convert commit notes to changelog lines.

Input: fix null deref in parser when file empty
Output: Fixed a crash when parsing empty files.

Input: bump axios 1.6 -> 1.7
Output: Updated the HTTP client library to 1.7.

Input: add --dry-run flag to deploy script
Output:
```

Pick examples that cover edge cases, vary them (so the model does not copy surface features) and include a negative example if a mistake is common.

Use when: you need consistent format, labelling or house style.

#### 4. Chain-of-thought (reasoning) prompts

**Chain-of-thought (CoT)** means asking the model to work through intermediate steps before answering. It helps on arithmetic, logic, debugging and planning. Modern models often reason by default or have a **thinking** or **extended thinking** mode that does this internally, so on those, switching the mode on usually beats typing "think step by step". See [[choosing-models]] and [[ai-engineering/chain-of-thought]].

Practical forms:

- "List your assumptions, then reason, then give the final answer in one line."
- "Trace the code with this input and show the value of each variable at each step."
- For decisions: "Give two options with pros and cons, then recommend one."

Caveat: the written reasoning is not always a faithful record of how the model got its answer. Verify the conclusion, do not just admire the steps.

Use when: the task has multiple dependent steps or you need to audit the logic.

#### 5. Critique and revise (self-refinement)

You make the model improve its own draft in a second turn, ideally with a different lens. Flow: draft, critique against a rubric, revise.

```text
Turn 1: Write the design doc section on retry policy.
Turn 2: Critique it against this rubric: (a) idempotency stated, (b) max retry
        budget stated, (c) failure modes listed. List gaps only.
Turn 3: Rewrite the section fixing exactly those gaps.
```

A model reviewing its own work in the same chat tends to agree with itself. Better: start a fresh chat for the critique, use a different model, or give an explicit rubric.

Use when: quality matters and you can write down what "good" means.

#### 6. Decomposition (break the task down)

Instead of one giant request, split it into stages and feed each result into the next. This is called **prompt chaining** ([[ai-engineering/prompt-chaining]]). Example for "add rate limiting to my API": (1) ask for a plan with options, (2) pick one, (3) ask for the implementation of one file, (4) ask for tests, (5) ask for a review of the diff.

You can also ask the model to decompose: "Before writing code, list the sub-tasks and the order you would do them. Wait for my approval."

Use when: the output is long, has many parts, or needs your decision midway.

#### 7. Templates (reusable prompts)

A **template** is a prompt with placeholders such as `{language}` or `{diff}` that you reuse. Templates turn one good prompt into a habit. Keep them in a notes file, a snippet manager, a Claude Project ([[context-projects-memory]]) or a repo folder like `prompts/`.

### Combining types

Real prompts mix types. A strong code-review prompt uses a role (reviewer), constraints (only report bugs, not style), a format (table with severity), a success check (cite line numbers) and a critique step ("re-read and remove any finding you are not sure of").

### Building a reusable prompt library

Treat prompts like code: name them, version them, and improve them when they fail.

1. **Capture**: when a prompt works well, copy it immediately with a note on what input it expects.
2. **Parameterise**: replace specifics with placeholders.
3. **Test on 3 inputs** including a bad one (empty, huge, adversarial).
4. **Record failures**: add a line under the prompt such as "Fails on diffs over 800 lines; split first".
5. **Review monthly**: delete what you no longer use.

Starter library for engineers: explain this stack trace, review this diff, write unit tests for this function, summarise this thread into decisions and actions, convert this SQL to an ORM query, draft a PR description, turn these notes into a runbook, quiz me on this topic.

### Comparison of prompt types

| Type | What you supply | Strength | Weakness | Best for |
| --- | --- | --- | --- | --- |
| Instruction | Task text | Fast, simple | Format drifts | Common tasks |
| Role | Perspective | Focuses attention | No new knowledge | Reviews, mock interviews |
| Few-shot | Examples | Locks format and tone | Uses tokens, examples can bias | Classification, rewriting |
| Chain-of-thought | Ask for steps | Better logic, auditable | Slower, steps can be unfaithful | Debugging, maths, planning |
| Critique and revise | Rubric, 2nd turn | Raises quality | Self-agreement bias | Docs, designs |
| Decomposition | Stages | Control, smaller errors | More turns | Large features |
| Template | Placeholders | Repeatable | Needs maintenance | Recurring chores |

## Example

### Example 1: weak versus strong debugging prompt

```text
Weak:
  my API returns 500, help

Strong:
  Role: senior Node.js engineer.
  Context: Express 5 on Node 22. POST /orders returns 500 only when the body
  has an empty items array. Stack trace below (trimmed).
  Task: find the most likely cause, give the 3 checks I should run in order,
  then propose a minimal fix.
  Constraints: do not suggest a rewrite; keep the response under 200 words.
  Format: numbered list, then a code block with the patch.

  <trace>
  TypeError: Cannot read properties of undefined (reading 'price')
      at total (src/orders.js:14:31)
  </trace>
```

Expected result shape: a diagnosis (code reads `items[0].price` without a length check), three ordered checks, and a patch guarding for empty arrays. If the model asks a clarifying question, answer it; that is a sign the context was thin.

### Example 2: critique and revise as a script

```python
# Two-pass drafting with an explicit rubric. Pseudocode-level client: call_model(prompt) -> str
RUBRIC = """Score 1-5 each: correctness, completeness of edge cases, clarity.
List concrete gaps only. No praise."""

def draft_then_fix(task: str) -> str:
    draft = call_model(task)
    critique = call_model(f"{RUBRIC}\n\nTASK:\n{task}\n\nDRAFT:\n{draft}")
    return call_model(
        f"Rewrite the draft fixing ONLY these gaps.\n\nGAPS:\n{critique}\n\nDRAFT:\n{draft}"
    )
```

Run the critique in a separate call (as above) so it is not anchored on the earlier conversation.

### Example 3: a reusable template

```text
# prompts/pr-review.md
You are a reviewer who assumes the author is competent but busy.
Review the diff for: logic bugs, missing error handling, security issues,
missing tests. Ignore formatting and naming unless it causes confusion.
Output a table: file | line | severity (high/med/low) | issue | suggested fix.
If you are not at least 70% sure, put it under "Questions" instead.

<language>{language}</language>
<context>{what_this_change_is_for}</context>
<diff>
{diff}
</diff>
```

## Pitfalls

- **Vague goals**: "make it better" has no target. State the criterion (faster, shorter, safer) and how you will measure it.
- **Missing context you assume is obvious**: versions, framework, constraints, what you already tried. Models fill gaps with the most common answer, which may not be yours.
- **Magic-phrase thinking**: "take a deep breath" or all-caps threats are folklore. Clear structure beats tricks.
- **Over-long prompts that bury the task**: put the task first or last, keep inputs delimited, and trim irrelevant background.
- **Trusting role prompts as authority**: "act as a senior security expert" does not make claims true. Verify technical claims.
- **Self-review in the same chat**: the model tends to approve its own work. Use a fresh chat, rubric or another model.
- **One-shot mega tasks**: large asks produce plausible but shallow output. Decompose and checkpoint.
- **Pasting secrets or customer data**: see [[ai-safety-privacy-users]].

> **Note:** Treat the first output as a draft from a fast junior colleague. Your job is to specify, check and decide; the model's job is to produce candidates quickly.

## Revision questions

<details>
<summary>What are the main parts of a good prompt, and which is most often missing?</summary>

Goal, context, constraints, output format and a success check. Context and the success check are most often missing, which is why answers are generic or miss what you actually needed.

</details>

<details>
<summary>When would you use few-shot prompting instead of a plain instruction?</summary>

When format, labels or tone must be consistent and are hard to describe in words. Two to five varied examples (including an edge case) show the pattern; the cost is extra tokens and the risk that the model copies incidental features of the examples.

</details>

<details>
<summary>Is "think step by step" still the right way to get better reasoning?</summary>

On current models with a thinking or extended-thinking mode, turning that mode on or raising the effort setting is usually better than a phrase. Asking for visible steps still helps when you want to audit logic, but the written reasoning is not guaranteed to reflect the real process, so verify the final answer.

</details>

<details>
<summary>Why is asking a model to critique its own answer in the same conversation unreliable, and how do you fix it?</summary>

It is anchored on its earlier output and tends to agree with it. Use a fresh chat or a different model, and give an explicit rubric so the critique lists concrete gaps rather than general approval.

</details>

<details>
<summary>How do you decide between one big prompt and a chain of smaller ones?</summary>

If the task has dependent stages, produces long output or needs a human decision partway, decompose it so each step is small and checkable. Use one prompt only when the task is small, well specified and easy to verify at the end.

</details>

<details>
<summary>How would you build and maintain a personal prompt library?</summary>

Save prompts that worked, replace specifics with placeholders, test on a few inputs including a bad one, note known failure cases beside each, store them where you will find them (Project, repo folder or notes) and prune monthly.

</details>

## Related

- [[context-projects-memory]] for giving the model standing context
- [[choosing-models]] for thinking modes and model tiers
- [[ai-for-learning]] for prompts that teach rather than answer
- [[ai-writing-communication]] for prompt patterns in docs and email
- [[ai-engineering/prompt-engineering]] for builder-level depth
- [[ai-engineering/few-shot-examples]] for example selection
- [[ai-engineering/chain-of-thought]] for reasoning prompts in depth
