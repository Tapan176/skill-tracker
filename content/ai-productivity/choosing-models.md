---
title: "Choosing the right model and mode"
summary: "How to pick between large, fast and small models, when to turn on thinking, how context windows and cost shape the choice, the current Claude 5 family, and how to test models on your own tasks."
parent: ai-tools-landscape
order: 10
level: beginner
tags: [models, claude, cost]
updated: 2026-12-09
sources:
  - https://platform.claude.com/docs/en/about-claude/models/overview
  - https://platform.claude.com/docs/en/build-with-claude/adaptive-thinking
  - https://academy.claude.com/courses/ai-capabilities-and-limitations
  - https://academy.claude.com/courses/claude-101
---

## TL;DR

Models come in **tiers**: large and smart but slower and pricier, balanced mid-tier, and small and fast. Modes such as **thinking** (letting the model reason before answering) trade time and tokens for accuracy on hard problems. Start with the balanced model, move up when quality fails, move down when the task is simple and repeated, and decide with a small test on your own tasks rather than leaderboards. As of December 2026 the Claude family is Fable 5.2, Opus 5.5, Sonnet 5.5 and Haiku 5.5.

## Explained simply

### The problem, before any jargon

AI companies do not offer one model. They offer several, at different sizes, and the choice changes how good, how fast and how expensive your results are. Pick the biggest every time and you wait longer, burn through your usage limit or your budget, and often get no better answer. Pick the smallest every time and you get shallow answers on hard problems. There is also a mode switch ("thinking") that makes a model slower and costlier but better at hard reasoning.

So you need a way to decide that does not depend on memorising product names, because the names and prices change every few months. The durable part is the trade-off, and it fits in four dials.

### The picture to keep in your head

Choosing a model is like choosing transport. A **bicycle** (the small, fast model) is perfect for the corner shop. A **car** (the balanced mid-tier) covers most trips. A **plane** (the largest model, often with thinking turned on) is right for crossing a continent, but silly for the corner shop, and you pay for the airport time. If the bicycle fails on a task, do not buy a plane before checking that you gave it the right address (the prompt and its context).

The four dials behind the analogy:

1. **Quality**: correctness on hard reasoning, long code, subtle writing.
2. **Speed (latency)**: time to first word and total time.
3. **Cost**: usually billed per **token**, a chunk of text of roughly three-quarters of an English word. Input tokens and output tokens are priced separately, and output costs more. On subscription plans, cost shows up as usage limits instead of dollars.
4. **Context**: the **context window** is how many tokens the model can consider at once: your prompt, attached files, the conversation so far and its own reply.

The three tiers sit on those dials. The **largest** models have the best quality and cost the most. The **balanced** tier has the best ratio of speed to quality. The **small** models are cheap and fast and good for narrow, well-defined jobs such as classification, extraction and routing.

**Thinking** (also called reasoning) means the model produces intermediate steps before the final answer. It helps with multi-step math, planning and debugging, and it costs extra output tokens and time. In the current Claude models thinking is adaptive, and an **effort** setting tells the model how hard to try. Check the docs for the exact levels per model.

### Step by step: cost of one task on two models

Take an illustrative task: 20,000 input tokens (say a long document) and 2,000 output tokens (the summary). Using list prices as of December 2026, in dollars per million tokens (MTok): Sonnet 5.5 is $2 in and $10 out; Haiku 5.5 is from $0.10 in and from $0.50 out.

1. Sonnet input: 20,000 / 1,000,000 x $2 = $0.040.
2. Sonnet output: 2,000 / 1,000,000 x $10 = $0.020.
3. Sonnet total: $0.060 per run, so 1,000 runs cost $60.
4. Haiku input: 20,000 / 1,000,000 x $0.10 = $0.002. Output: 2,000 / 1,000,000 x $0.50 = $0.001. Total about $0.003 per run.
5. $0.060 / $0.003 = 20, so Haiku is roughly 20 times cheaper here.

That is arithmetic on list prices, not a measured result, and batch or cache discounts change it. It shows why small models win at volume: 10,000 tickets to classify at $0.003 each is $30, against $600. But a cheap wrong answer is not cheap, so the next section shows how to check.

### How to decide with a 30-minute test

1. Collect 5 to 10 real tasks you did recently (a bug description, an email to rewrite, a design question).
2. For each, write a short checklist of what a good answer needs.
3. Run each task on two or three models or modes, with the identical prompt.
4. Score pass or fail on each checklist item. Note time and, if visible, token use.
5. Choose the cheapest option that passes nearly all items. Keep a stronger one for the failures.

Do this instead of trusting leaderboards, which may not match your domain. This is a tiny version of the discipline builders call evals ([[ai-engineering/evals]]).

### The order of moves when an answer is poor

Fix the prompt and context before paying for a bigger model: add the goal, constraints, relevant files, examples and a definition of done. Most "the model is dumb" problems are missing information. Then try thinking or higher effort. Move up a tier last. In the other direction, if the output is good and the task repeats a lot, try a smaller model and compare on your checklist.

### Context and thinking in practice

- A large window lets you attach a whole module or long document, but accuracy is not uniform across it. Details buried in the middle of a very long input can be missed, so put the key question clearly and quote the part you care about.
- Long chats cost more on every turn, because the history is re-sent. Start a new chat for a new task ([[context-projects-memory]]).
- Use more thinking when a wrong answer is expensive or the problem has many dependent steps (debugging a race condition, planning a database migration). Use less for formatting, rewriting and lookups.

### How you will use this

- Renaming and reformatting hundreds of log lines: small model, no thinking.
- Drafting an email or polishing tone: balanced model.
- Debugging across five files: large model, high effort.
- Classifying 10,000 tickets through the API: small model, batch.
- Summarising a long PDF: balanced model with a large window.
- As of December 2026 the Claude family is Fable 5.2, Opus 5.5, Sonnet 5.5 and Haiku 5.5 (all with a 1M-token window and 128K max output per the models overview). Treat the tier logic as durable and the names and prices as perishable, and always check the current overview page, since the options in a chat app also depend on your plan.

## Core idea

### The four dials

Every choice is a trade between four things:

1. **Quality**: correctness on hard reasoning, long code, subtle writing.
2. **Speed (latency)**: time to first word and total time.
3. **Cost**: usually billed per **token** (a chunk of text, roughly three-quarters of an English word). Input tokens and output tokens are priced separately, output costing more. On subscription plans, cost shows up as usage limits instead of dollars.
4. **Context**: the **context window** is how many tokens the model can consider at once: your prompt, attached files, conversation history and its own reply. Beyond it, older material is dropped or summarised.

Bigger models usually score higher on quality and cost more and run slower. Smaller models are cheaper and faster and are good enough for narrow, well-defined tasks.

### Model tiers

| Tier | Typical job | Strengths | Weaknesses |
| --- | --- | --- | --- |
| **Frontier / largest** | Hard reasoning, long-running agent work, tricky debugging, architecture | Highest accuracy, best at multi-step planning | Slowest, most expensive, easy to overuse |
| **Balanced (mid)** | Daily coding, writing, analysis, most agent work | Best speed-to-quality ratio | Can miss on the hardest problems |
| **Small / fast** | Classification, extraction, routing, short summaries, high-volume tasks | Very fast and cheap | Weaker at nuance and long chains of reasoning |

### The current Claude family (as of December 2026)

From Anthropic's model overview page. All four list a 1M-token context window and 128K max output. Prices are per million tokens (MTok), input / output, for API use:

| Model | API ID | Price in / out per MTok | Pitch |
| --- | --- | --- | --- |
| Claude Fable 5.2 | `claude-fable-5-2` | $8 / $40 | Demanding reasoning and long-horizon agentic work |
| Claude Opus 5.5 | `claude-opus-5-5` | $4 / $20 | Long-running agentic coding and knowledge work; the page's default recommendation |
| Claude Sonnet 5.5 | `claude-sonnet-5-5` | $2 / $10 | Best combination of speed and intelligence |
| Claude Haiku 5.5 | `claude-haiku-5-5` | from $0.10 / from $0.50 | High-volume, latency-sensitive work: classification, extraction, routing |

Model names, prices and defaults change often. Read the overview page before deciding, and in chat apps note that the available picker options depend on your plan.

Other vendors have the same shape: a flagship, a mid-tier and a small model (for example OpenAI's GPT family with "mini" variants, Google's Gemini Pro and Flash). Map them to the tiers above rather than memorising names.

### Thinking and reasoning modes

A **reasoning** or **thinking** model produces hidden or visible intermediate steps before the final answer. This improves multi-step math, planning, debugging and tricky logic and costs extra output tokens and time.

Variants you will meet:

- **Always-on or adaptive thinking**: the model decides how much to think based on difficulty. On the Claude 5 models the docs describe thinking as adaptive; there is an **effort** setting (for example low, medium, high) that tells it how hard to try. Check the docs for the exact levels per model.
- **Extended thinking (older term)**: you gave an explicit thinking token budget. Still the term in many apps and older docs.
- **Toggle in chat apps**: a switch or model option such as "think longer".
- **Non-reasoning "instant" modes**: no deliberation, fastest, fine for rewriting and lookups.

Rule of thumb: use more thinking when a wrong answer is expensive or the problem has many dependent steps; use less when you need speed or the task is mostly formatting and recall.

### Context window decisions

- A large window lets you attach a whole module or long document. It does not mean accuracy is uniform across all of it; models can miss details buried in the middle of very long inputs, so put key instructions and questions clearly, and quote the section you care about.
- Long contexts cost more on every turn because the history is re-sent. Start a **new chat** for a new task.
- When a tool compacts or summarises history, details are lost. Re-state critical constraints. See [[context-projects-memory]].

### Switching rules

```mermaid
flowchart TD
  S["Start with balanced model"] --> Q{"Output good enough?"}
  Q -->|yes| R{"Task repeated or high volume?"}
  R -->|yes| T["Try small model, compare"]
  R -->|no| K["Keep going"]
  Q -->|no| P{"Is the prompt clear<br/>with context?"}
  P -->|no| F["Fix prompt first"]
  P -->|yes| U["Turn on thinking or move up a tier"]
```

Notice the order: fix the prompt and context before paying for a bigger model. Most "the model is dumb" problems are missing information.

### Evaluate on your own tasks

A mini evaluation takes 30 minutes:

1. Collect 5 to 10 real tasks you did recently (a bug description, an email to rewrite, a design question).
2. Write what a good answer needs, as a short checklist per task.
3. Run each task on two or three models or modes with the same prompt.
4. Score pass/fail per checklist item. Record time and, if visible, token usage.
5. Choose the cheapest option that passes nearly all items; keep a stronger one for the failures.

This is a tiny version of the **evals** discipline builders use: [[ai-engineering/evals]].

## Example

### Example 1: a model-per-task cheat sheet

| Task | Model and mode | Why |
| --- | --- | --- |
| Rename and reformat 200 log lines | Small, no thinking | Mechanical, high volume |
| Draft an email, polish tone | Balanced | Quality writing, quick |
| Debug a race condition across 5 files | Large with high effort | Multi-step reasoning, costly mistakes |
| Classify 10k support tickets | Small via API, batch | Cost per item matters |
| Plan a database migration | Large, thinking on | Hard to reverse, many dependencies |
| Summarise a 300-page PDF | Balanced with large context | Needs reading, not deep reasoning |

### Example 2: a rough cost calculation (illustrative)

Using the listed Sonnet 5.5 prices ($2 in, $10 out per MTok) and an illustrative task of 20,000 input tokens and 2,000 output tokens:

```
input : 20,000 / 1,000,000 * $2  = $0.040
output:  2,000 / 1,000,000 * $10 = $0.020
total : $0.060 per run
1,000 runs = $60
```

On Haiku 5.5 with the "from" prices ($0.10 / $0.50) the same run would be about $0.003, roughly 20 times cheaper, which is why small models win at volume if they pass your checklist. These figures are arithmetic on list prices, not measured results; check current prices and any batch or cache discounts.

### Example 3: a tiny comparison harness

```python
# compare.py - run the same tasks on several models (pip install anthropic)
import time, anthropic

client = anthropic.Anthropic()  # reads ANTHROPIC_API_KEY from the environment
tasks = ["Explain the CAP theorem in 3 bullets.", "Write a SQL query for the top 3 customers by revenue."]
models = ["claude-haiku-5-5", "claude-sonnet-5-5"]

for m in models:
    for t in tasks:
        start = time.time()
        r = client.messages.create(model=m, max_tokens=500,
                                   messages=[{"role": "user", "content": t}])
        print(m, f"{time.time()-start:.1f}s", r.usage.output_tokens, "tokens")
        print(r.content[0].text[:200], "\n---")
```

Expected output: per model and task, elapsed seconds, output token count and the first 200 characters. You then score the answers against your checklist by hand.

## Pitfalls

- **Always using the biggest model.** It wastes time and quota; most tasks are fine on the balanced tier.
- **Upgrading to fix a bad prompt.** Add context, examples and acceptance criteria first.
- **Leaving thinking on for trivial tasks.** It burns tokens and adds latency.
- **Trusting leaderboards.** Public benchmarks may not match your domain and models may be tuned toward them.
- **Never starting a new chat.** Long histories slow responses, cost more and let old instructions contaminate new tasks.
- **Ignoring output limits.** A huge input window does not guarantee unlimited output; ask for long output in parts.
- **Assuming the name tells the generation.** "Sonnet" in different years means different capability; always check the version.

> **Note:** Model names, tiers, prices and "effort" levels in this note are a December 2026 snapshot from the Anthropic models overview. Treat the tier logic as durable and the numbers as perishable.

## Revision questions

<details>
<summary>What are the main trade-offs when choosing between a large and a small model?</summary>

Quality and reasoning depth versus speed and cost. Large models handle hard multi-step problems; small models are cheaper and faster and suffice for narrow tasks like classification, extraction and routing.

</details>

<details>
<summary>When is it worth using thinking or extended reasoning?</summary>

When the task has many dependent steps or a wrong answer is costly: debugging, planning, math, architecture. Skip it for formatting, rewriting and simple lookups where it only adds latency and tokens.

</details>

<details>
<summary>Why not just pick the biggest context window available?</summary>

Longer contexts cost more per turn, may slow responses and can dilute attention to details in the middle. Include only what is relevant and start fresh chats for new tasks.

</details>

<details>
<summary>A model gives a poor answer. What do you try before upgrading the model?</summary>

Check the prompt: add the goal, constraints, relevant files or data, examples and a definition of done. Then try thinking or higher effort. Upgrade the tier last.

</details>

<details>
<summary>How would you compare two models for your team's work?</summary>

Collect 5 to 10 real tasks, write pass/fail checklists, run each model with identical prompts, record quality, time and tokens, and choose the cheapest model that passes nearly all items.

</details>

<details>
<summary>Why are input and output tokens priced differently?</summary>

Generating output requires sequential computation per token, which is costlier than processing the input in parallel, so output tokens are priced higher. This is why asking for concise output cuts cost.

</details>

## Related

- [[ai-tools-landscape]] for the tool categories the models power
- [[prompting-everyday-work]] for fixing the prompt before changing the model
- [[context-projects-memory]] for managing what is in the window
- [[ai-engineering/tokens-context-windows]] for token and window mechanics
- [[ai-engineering/evals]] for systematic evaluation
- [[ai-engineering/llm-observability-cost]] for tracking cost at scale
