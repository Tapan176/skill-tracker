---
title: "Agent and workflow patterns"
summary: "The five reusable shapes for LLM systems: prompt chaining, routing, parallelisation (sectioning and voting), orchestrator-workers and evaluator-optimizer, with when to use each, how they combine, and runnable Claude examples."
parent: agents
order: 10
level: intermediate
tags: [agents]
updated: 2026-12-09
sources:
  - https://www.anthropic.com/engineering/building-effective-agents
  - https://academy.claude.com/courses/building-with-the-claude-api
  - https://platform.claude.com/docs/en/build-with-claude/structured-outputs
  - https://docs.python.org/3/library/asyncio-task.html
---

## TL;DR

Most useful LLM systems are not free-roaming agents but small compositions of model calls arranged in a few recurring shapes. **Prompt chaining** runs steps in sequence; **routing** classifies an input and sends it to a specialised handler; **parallelisation** runs independent calls at once, either splitting the work (sectioning) or repeating it to compare answers (voting); **orchestrator-workers** lets a model break a task into sub-tasks at run time and delegate them; **evaluator-optimizer** has one call produce and another critique until a quality bar is met. Pick the simplest pattern that solves the problem and add autonomy only when it measurably helps.

## Explained simply

### The problem, before any jargon

When people first build with a language model, they usually try one of two extremes. Either they write one giant prompt that asks the model to do everything at once ("read this email, decide what it is about, look up the order, write a reply, check the tone"), or they hand the model a pile of tools and let it run free as an "agent". The giant prompt gets confused and is hard to debug: when the output is wrong, you cannot tell which part failed. The free-roaming agent is slow, expensive and unpredictable.

Most real systems sit in between. They are a handful of model calls wired together with ordinary code, and the wiring falls into a few shapes that keep repeating. Knowing those shapes lets you pick the simplest one that works, instead of reinventing a structure (or reaching for an agent) every time.

### The picture to keep in your head

Think of a restaurant kitchen. Each cook is one **model call**: a single request to the model with a prompt, which returns some text. A cook can be given recipes to look up (**retrieval**), equipment to use (**tools**) and notes from earlier (**memory**). That equipped cook is called the **augmented LLM**, and it is the building block of every pattern. The kitchen's layout (who passes what to whom) is plain code you write.

- **Prompt chaining** is an assembly line: one cook preps, the next cooks, the next plates. Between stations, someone checks the tray. That check is a **gate**: a few lines of ordinary code (is the outline exactly 3 bullets? is this valid JSON?) that stops bad work before it reaches the next step.
- **Routing** is the waiter reading each order and sending it to the right station: desserts to pastry, steaks to the grill, a glass of water straight from the bar. The waiter is the **router**, a cheap first call that labels the input.
- **Parallelisation** is several cooks working at the same time. In **sectioning** they make different parts of the same meal. In **voting** three cooks taste the same sauce and the majority decides.
- **Orchestrator-workers** is the head chef reading an unusual banquet order, deciding on the spot which dishes are needed, assigning them, and assembling the plates. The **orchestrator** is the model that plans; the **workers** are the calls that do each piece.
- **Evaluator-optimizer** is the chef tasting a dish, saying "more acid", and the cook adjusting until the chef nods. One call generates, another evaluates against stated criteria and sends feedback.

An **agent** is different from all five: a chef dropped into an unfamiliar kitchen with a goal and no recipe, deciding each next step from what just happened, for an unknown number of steps.

### Step by step: one support message through the kitchen

A customer writes: "My card was charged twice and the app now shows a 500 error!" Here is how a small system built from these patterns handles it.

1. **Route.** Code sends the message to a small, fast model (Claude Haiku) with the prompt "Classify as billing, technical or other. One word only." It replies `billing`.
2. **Check the route.** Code lowercases the label and checks it is one of the three known routes. If the model had replied something odd like "Billing issue.", code would fall back to `other` instead of crashing. This is a gate.
3. **Run two calls in parallel (sectioning).** At the same moment, code sends two independent requests: the message to a stronger model with a "billing specialist" system prompt, and the message to Haiku with "Rate urgency 1 to 5. Digit only."
4. **Combine in code.** Both come back. Code builds a result: route `billing`, urgency `4`, and the specialist's answer starting "I'm sorry about the double charge...".

| Step | Pattern | Model | Output |
| --- | --- | --- | --- |
| 1 | Routing | Haiku | `billing` |
| 2 | Gate (code) | none | `billing` accepted |
| 3a | Sectioning | Opus | drafted reply |
| 3b | Sectioning | Haiku | `4` |
| 4 | Combine (code) | none | one result object |

No agent was needed. Four short steps, two of them plain code, and every intermediate value can be printed and inspected.

Now imagine the request was "Write a one-page onboarding guide for a new backend developer." You cannot know in advance how many sections it needs. So an orchestrator call plans the sub-tasks (say, five: setup, codebase tour, code review norms, deployment, who to ask). Five worker calls write them in parallel. One call combines them. Then an evaluator checks "covers setup, review norms and who to ask, under 350 words". In round 0 it rejects the draft (too long); the generator revises; in round 1 it approves. The loop is capped at 3 rounds so it can never run forever.

### Sectioning versus orchestrator-workers

These look alike because both run several calls and combine the results. The difference is who decides the pieces. In sectioning, **you** fix the sub-tasks in code ahead of time (always "answer" plus "rate urgency"). In orchestrator-workers, **the model** decides them for each input (this guide needs five sections, the next might need three). Use sectioning when the split is always the same, and orchestrator-workers when it depends on the input.

### Why each pattern costs something

- Chaining adds **latency**, because steps wait for each other.
- Parallel calls are faster than running them in sequence, but use more **tokens** (the units models are billed in). Voting multiplies them by the number of votes.
- Evaluator loops can run several rounds, so always set a **round limit**.
- Routing can **misroute**, so test the router separately and give it a safe "other" route.

The rule of thumb: start with one well-written prompt. Add a pattern only when a test shows it helps, and add agent-style autonomy last.

### How you will use this

- A task with fixed steps where each step is easier than the whole (extract, validate, report): prompt chaining with a code check between steps.
- Inputs of clearly different kinds (refunds, bugs, FAQs): routing, with cheap models for easy cases.
- Independent parts of one job, or a need for more confidence: parallel sectioning or voting.
- Work whose pieces you cannot list until you see the input: orchestrator-workers.
- A clear quality bar and output that improves with feedback: evaluator-optimizer, using tests or a linter as the evaluator when one exists.
- Patterns combine freely: a router can send hard cases to an orchestrator whose final output goes through an evaluator.

## Core idea

### The building block: the augmented LLM

Every pattern is built from one unit: a model call enhanced with **retrieval** (see [[rag]]), **tools** (see [[tool-use]]) and **memory**. Patterns are just different ways of wiring these units together with ordinary code. The code between calls is where you add **gates** (programmatic checks), logging and limits.

### Pattern 1: Prompt chaining

Break a task into fixed steps, each an LLM call that consumes the previous output.

```mermaid
flowchart LR
  In["Input"] --> S1["Call 1: outline"] --> G{"Gate: valid?"}
  G -->|yes| S2["Call 2: draft"] --> S3["Call 3: translate"] --> Out["Output"]
  G -->|no| Fail["Stop or retry"]
```

- **Use when** the task decomposes cleanly into known steps, and each step is easier than the whole.
- **Gain**: higher accuracy per step, easy debugging (inspect each intermediate output), and gates that stop bad work early.
- **Cost**: more latency (calls run in sequence).
- **Examples**: outline, check outline, write document; extract data, validate, generate report. More detail in [[prompt-chaining]].

### Pattern 2: Routing

A first call (or a cheap classifier) labels the input, and code sends it to a specialised prompt, tool set or model.

```mermaid
flowchart LR
  In["Request"] --> R{"Router"}
  R -->|refund| A["Refund flow"]
  R -->|technical| B["Tech support prompt + tools"]
  R -->|simple FAQ| C["Small fast model"]
```

- **Use when** inputs fall into distinct categories that are better handled separately.
- **Gain**: each handler gets a focused prompt; easy cases go to a cheaper model such as Claude Haiku, hard ones to Claude Opus.
- **Risk**: misrouting. Evaluate the router on its own (see [[evals]]) and give it an "other / unsure" route.

### Pattern 3: Parallelisation

Run independent calls at the same time and combine results in code. Two flavours:

| Flavour | What runs in parallel | Example |
| --- | --- | --- |
| **Sectioning** | Different sub-tasks of the same job. | Review a contract for legal risk, pricing terms and data-privacy clauses separately. Or one call answers while another screens for policy violations. |
| **Voting** | The same task several times (or with different prompts). | Three independent reviews of code for security bugs; flag if any finds one, or take the majority. |

- **Use when** sub-tasks are independent (sectioning) or you want more confidence (voting).
- **Gain**: lower latency than sequential calls, more focused attention per aspect, and diversity of opinions.
- **Cost**: more tokens; voting multiplies them.

### Pattern 4: Orchestrator-workers

A central **orchestrator** model reads the task, decides at run time what sub-tasks are needed, hands each to a **worker** call, then **synthesises** the results.

```mermaid
flowchart TD
  T["Task"] --> O["Orchestrator: plan sub-tasks"]
  O --> W1["Worker 1"]
  O --> W2["Worker 2"]
  O --> W3["Worker N"]
  W1 --> Syn["Orchestrator: synthesise"]
  W2 --> Syn
  W3 --> Syn
  Syn --> Res["Result"]
```

- **Difference from sectioning**: in sectioning *you* fix the sub-tasks in code; here the *model* decides them per input (how many files to change, which sources to research).
- **Use when** you can't predict the sub-tasks in advance: multi-file code changes, research across an unknown number of sources.
- This is the bridge to multi-agent systems; when workers are themselves agents with their own tools and contexts, they are **subagents** (see [[subagents]]).

### Pattern 5: Evaluator-optimizer

One call **generates**, another **evaluates** against criteria and gives feedback, and the loop repeats until the evaluator approves or a round limit is reached.

```mermaid
flowchart LR
  G["Generator"] -->|draft| E["Evaluator"]
  E -->|"feedback"| G
  E -->|"approved"| Out["Final"]
```

- **Use when** there are clear evaluation criteria and iteration demonstrably improves results (a human reviewer's feedback would help): literary translation, writing to a strict style guide, code that must pass checks.
- **Tip**: when a mechanical check exists (tests, a linter, a schema), use it as the evaluator instead of, or before, a model.
- **Cost**: several rounds of calls; always cap the rounds.

### Agents: the open-ended case

When even the orchestrator's plan can't be fixed and the model must react to results step by step for an unknown number of turns, you have an **autonomous agent** (see [[agents]]): one model, tools, a loop and guardrails.

### Choosing a pattern

| Question | If yes |
| --- | --- |
| Can one well-written prompt do it? | Single call. Stop here. |
| Are the steps fixed and sequential? | Prompt chaining |
| Do inputs fall into distinct types needing different handling? | Routing |
| Are there independent parts, or do you need multiple opinions? | Parallelisation |
| Are sub-tasks unknown until you see the input? | Orchestrator-workers |
| Is there a clear quality bar and iteration helps? | Evaluator-optimizer |
| Must the system react step by step to an open-ended environment? | Agent |

Patterns combine freely: a router may send hard cases to an orchestrator whose workers run in parallel and whose final output passes through an evaluator.

### Framework or plain code?

Agent frameworks can speed up prototyping but add layers that hide the prompts and responses, which makes debugging harder. Every pattern here is a few dozen lines with the plain SDK. Start there, and if you adopt a framework, make sure you understand what it sends to the model.

## Example

Setup: `pip install anthropic pydantic`, then `ant auth login` (or set `ANTHROPIC_API_KEY`). A shared helper used by all examples (save as `llm.py`):

```python
# llm.py
import anthropic

client = anthropic.Anthropic()
async_client = anthropic.AsyncAnthropic()

def ask(prompt: str, system: str = "", model: str = "claude-opus-5-5", effort: str = "low") -> str:
    extra = {"system": system} if system else {}       # omit an empty system prompt
    r = client.messages.create(
        model=model, max_tokens=4000,
        output_config={"effort": effort},
        messages=[{"role": "user", "content": prompt}],
        **extra,
    )
    return "".join(b.text for b in r.content if b.type == "text").strip()

async def ask_async(prompt: str, system: str = "", model: str = "claude-opus-5-5") -> str:
    extra = {"system": system} if system else {}
    r = await async_client.messages.create(
        model=model, max_tokens=4000,
        output_config={"effort": "low"},
        messages=[{"role": "user", "content": prompt}],
        **extra,
    )
    return "".join(b.text for b in r.content if b.type == "text").strip()
```

### 1. Prompt chaining with a gate

```python
from llm import ask

topic = "why unit tests matter"

outline = ask(f"Write a 3-bullet outline for a 100-word blog intro about {topic}. Bullets only.")
bullets = [l for l in outline.splitlines() if l.strip().startswith(("-", "*", "•"))]
if len(bullets) != 3:                                  # gate: plain code check between steps
    raise SystemExit(f"Outline failed the gate:\n{outline}")

draft = ask(f"Write a 100-word intro following this outline exactly:\n{outline}")
headline = ask(f"Give one headline (max 8 words) for this text, headline only:\n{draft}")

print(headline, "\n", draft[:160], "...")
```

Example output:

```text
Tests Today, Fewer Fires Tomorrow
 Every developer has shipped a "tiny fix" that broke something far away. Unit tests are the cheapest insurance against that ...
```

### 2. Routing plus parallel sectioning

```python
import asyncio
from llm import ask, ask_async

ROUTES = {
    "billing": "You are a billing specialist. Be precise about refunds and invoices.",
    "technical": "You are a senior support engineer. Give numbered troubleshooting steps.",
    "other": "You are a friendly general assistant.",
}

def route(msg: str) -> str:
    label = ask(f"Classify as billing, technical or other. One word only.\n\n{msg}",
                model="claude-haiku-5-5").lower()       # cheap model for the router
    return label if label in ROUTES else "other"        # safe fallback for odd output

async def handle(msg: str) -> dict:
    label = route(msg)
    # Sectioning: answer and screen for urgency at the same time
    answer, urgency = await asyncio.gather(
        ask_async(msg, system=ROUTES[label]),
        ask_async(f"Rate urgency 1-5 for this customer message. Digit only.\n\n{msg}",
                  model="claude-haiku-5-5"),
    )
    return {"route": label, "urgency": urgency, "answer": answer[:80] + "..."}

print(asyncio.run(handle("My card was charged twice and the app now shows a 500 error!")))
```

Example output:

```text
{'route': 'billing', 'urgency': '4', 'answer': "I'm sorry about the double charge. Here's what happens next: the duplicate payment..."}
```

### 3. Orchestrator-workers with an evaluator-optimizer finish

```python
import asyncio
from pydantic import BaseModel
from llm import client, ask, ask_async

class Plan(BaseModel):
    subtasks: list[str]          # the orchestrator decides how many and which

class Review(BaseModel):
    approved: bool
    feedback: str

task = "Write a one-page onboarding guide for a new backend developer joining a Python team."

# Orchestrator: plan sub-tasks at run time (structured output so code can use them)
plan = client.messages.parse(
    model="claude-opus-5-5", max_tokens=4000,
    messages=[{"role": "user", "content": f"Split into 3-5 independent writing sub-tasks:\n{task}"}],
    output_format=Plan,
).parsed_output
print("plan:", plan.subtasks)

async def run_workers():
    return await asyncio.gather(*[
        ask_async(f"Write 2-3 sentences for this section of an onboarding guide: {s}")
        for s in plan.subtasks
    ])
sections = asyncio.run(run_workers())

draft = ask("Combine these sections into one coherent guide with headings:\n\n" + "\n\n".join(sections))

# Evaluator-optimizer loop, capped at 3 rounds
for round_no in range(3):
    review = client.messages.parse(
        model="claude-opus-5-5", max_tokens=4000,
        system="Approve only if the guide covers setup, code review norms and who to ask for help, in under 350 words.",
        messages=[{"role": "user", "content": draft}],
        output_format=Review,
    ).parsed_output
    print(f"round {round_no}: approved={review.approved} | {review.feedback[:70]}")
    if review.approved:
        break
    draft = ask(f"Revise the guide using this feedback:\n{review.feedback}\n\nGUIDE:\n{draft}")

print(draft[:200], "...")
```

Example output:

```text
plan: ['Local environment setup', 'Codebase tour', 'Code review norms', 'Deployment basics', 'Who to ask for help']
round 0: approved=False | Over 350 words; deployment section is too detailed for page one ...
round 1: approved=True | Covers all required topics concisely.
# Welcome to the Backend Team
## Setting up
Clone the monorepo and run `make dev` ...
```

## Pitfalls

- **Reaching for an agent first.** Start with one call, then the simplest pattern. Add complexity only when an eval shows it helps.
- **No gates in chains.** Without checks between steps, an early mistake flows silently to the end. Validate intermediate outputs in code.
- **Routers without a fallback.** Unexpected labels crash the flow or go to the wrong handler. Normalise output and provide an "other" route; better, use structured outputs with an enum.
- **Parallelising dependent work.** If section B needs section A's result, running them together produces inconsistencies. Chain those steps instead.
- **Unbounded evaluator loops.** Generator and evaluator can disagree forever. Cap rounds and keep the best version.
- **Evaluator with vague criteria.** "Is it good?" leads to random approval. Give explicit, checkable criteria, or use real checks (tests, schemas).
- **Losing track of cost.** Voting and orchestration multiply calls. Log tokens per pattern step and use smaller models for routers and workers where evals allow.

> **Note:** Patterns are just code around model calls. Choose the simplest shape that fits, put deterministic checks between calls, cap every loop, and measure before adding autonomy.

## Revision questions

<details>
<summary>What is the difference between sectioning and orchestrator-workers?</summary>

In sectioning, your code defines the fixed set of parallel sub-tasks. In orchestrator-workers, a model decides at run time which and how many sub-tasks are needed, then combines the workers' results.

</details>

<details>
<summary>When does routing pay off?</summary>

When inputs fall into distinct categories that benefit from different prompts, tools or models, for example sending simple FAQs to a fast cheap model and complex issues to a stronger model with tools.

</details>

<details>
<summary>What is a gate in prompt chaining, and why use one?</summary>

A programmatic check between steps (format, length, validity). It catches a bad intermediate result early instead of letting it corrupt later steps.

</details>

<details>
<summary>What would happen if an evaluator-optimizer loop had no round limit and a strict evaluator?</summary>

It could loop indefinitely, burning tokens without converging. Always cap rounds and fall back to the best draft so far.

</details>

<details>
<summary>Give one use of voting.</summary>

Run the same security review prompt three times (or with three different prompts) and flag code if any run finds a vulnerability, or take the majority verdict for a classification.

</details>

<details>
<summary>Which pattern fits "translate a 10-chapter manual into French, matching a style guide"?</summary>

Parallel sectioning by chapter (independent work), then an evaluator-optimizer pass per chapter against the style guide; a final chained step can check terminology consistency across chapters.

</details>

<details>
<summary>Practical: turn example 2's router output into a structured, validated label.</summary>

Define a Pydantic model with a field `route: Literal["billing", "technical", "other"]` and call `client.messages.parse(..., output_format=RouteModel)` with the Haiku model; then `parsed_output.route` is guaranteed to be one of the three values.

</details>

## Related

- [[agents]]
- [[subagents]]
- [[prompt-chaining]]
- [[tool-use]]
- [[evals]]
- [[structured-output]]
