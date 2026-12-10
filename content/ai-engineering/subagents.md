---
title: "Subagents and multi-agent systems"
summary: "Delegating work from a main agent to subagents that run in their own fresh context windows: why context isolation helps, how orchestration and parallel fan-out work, how to define subagents in Claude Code and on the API, and the token-cost trade-offs."
parent: agents
order: 20
level: advanced
tags: [agents]
updated: 2026-12-09
sources:
  - https://academy.claude.com/courses/introduction-to-subagents
  - https://academy.claude.com/courses/claude-code-101
  - https://code.claude.com/docs/en/sub-agents
  - https://code.claude.com/docs/en/agent-sdk/overview
  - https://www.anthropic.com/engineering/multi-agent-research-system
  - https://www.anthropic.com/engineering/building-effective-agents
---

## TL;DR

A **subagent** is a separate agent that a main agent (the **orchestrator**) starts to handle one sub-task. It gets its own fresh **context window**, its own instructions and usually a restricted tool set; it does the messy work (reading 40 files, running searches) and returns only a short summary. This keeps the main agent's context clean and focused, lets independent work run in parallel, and allows cheaper models for simple jobs. The price is more total tokens, coordination overhead, and lost detail at each hand-off, so use subagents for big, separable, read-heavy tasks, not for everything.

## Explained simply

### The problem, before any jargon

A language model has a limited working memory called its **context window**: everything it can "see" at once, including your instructions, its own earlier steps, and every file or search result it has read. An **agent** is a model running in a loop: it decides on an action (read a file, run a search, call an API), sees the result, and decides the next action. Every one of those results stays in the context window.

On a big task, such as "find every place we call the payments API and judge how risky an upgrade is", a single agent might read 40 files and run dozens of searches. Its context fills with hundreds of lines it no longer needs. Three things go wrong. Each new step costs more, because the whole history is sent to the model again. Quality drops, because the important facts are buried in noise. And eventually the window is full, so older material has to be squeezed or thrown away.

**Subagents** are the fix: instead of doing all the messy work in one context, the main agent hands pieces of the job to helper agents, each with its own clean context, and only gets their short reports back.

### The picture to keep in your head

Picture a detective working a large case.

- The detective is the **orchestrator** (also called the lead or main agent). It plans the work, decides what to delegate, and combines the results.
- The detective's desk is the orchestrator's context window. If every receipt and phone record lands on it, the important clue gets lost.
- The detective sends assistants out. Each assistant is a **subagent**: a separate agent with its own fresh context window, its own instructions and usually a limited set of tools.
- Each assistant gets a written **brief**: the goal, the scope, any constraints, and the exact format of the report. The assistant knows nothing else about the case, so the brief must be complete.
- Each assistant works in their own office with their own pile of papers. When they finish, the pile is thrown away and only a one-page report returns to the detective. Keeping the mess out of the main desk is called **context isolation**.
- Sending three assistants out at once and then collecting their reports is **fan-out** and **fan-in**.
- If an important detail never made it into an assistant's report, the detective never sees it. That is **hand-off loss**.

Where the analogy breaks: assistants cost money even when the case is easy. Every subagent has its own system prompt, tool definitions and exploration, so the total number of **tokens** (the chunks of text a model reads and writes, which is how usage is billed) goes up, not down.

### Step by step: running tests through a subagent in Claude Code

Suppose you have defined a `test-runner` subagent in `.claude/agents/test-runner.md`, allowed only the tools `Read, Grep, Glob, Bash`, told it never to edit files, and set `model: haiku` so it runs on a cheaper model. You ask the main session: "Use the test-runner subagent to check the payments module."

1. **The orchestrator writes the brief.** It sends the subagent a task such as "run the payments tests, explain each failure, report in the Result / Failures / Obstacles format".
2. **The subagent starts empty.** Its context holds only its own system prompt (from the Markdown file) and the brief. It does not see your earlier conversation.
3. **The subagent explores.** It finds the test command, runs it, and gets hundreds of lines of output. It opens `payments/test_refund.py` and `payments/test_fx.py` and reads the relevant source. All of this lands in the subagent's context only.
4. **The subagent writes its report** in the requested shape: "FAIL: 41 passed, 2 failed", then one line per failure with file, line number and likely cause (a rounding bug from using a float instead of a decimal type, and a missing EUR rate in a test fixture), then "Obstacles: none".
5. **The subagent's context is discarded.** Only those few lines travel back.
6. **The main session's context grows by just the brief and the report.** It can now decide what to fix, with a clean desk.

| | Main session context | Subagent context |
| --- | --- | --- |
| Before | your conversation | (does not exist) |
| During | unchanged, waiting | brief + test output + source files |
| After | + brief + 6-line report | thrown away |

### When subagents help and when they hurt

They help with **read-heavy exploration** (searching a codebase, scanning logs), **independent parallel work** (review five modules at once, so total waiting time drops), **specialisation** (a reviewer with a strict checklist and read-only tools), **cost tiering** (cheap models for simple workers, a stronger model for the orchestrator), and **least privilege** (a worker that only reads gets no write or shell tools).

They hurt when sub-tasks are tightly coupled and need each other's details, when the task is tiny (starting a subagent to read one short file costs more than reading it directly), when two subagents would edit the same files at once, and when the orchestrator needs to see raw evidence to make its next decision. Anthropic reported that in its own multi-agent research system, multi-agent runs used roughly 15 times the tokens of a chat interaction (a 2025 figure for that system, not a general rule), which paid off only because the tasks were broad and valuable.

### What makes a good brief

- The goal, the scope, and concrete inputs (paths, IDs, constraints).
- A fixed output shape (findings, evidence with file and line, confidence), so several reports can be merged.
- An "Obstacles" section, so the worker reports what blocked it instead of guessing.
- A limited tool list and a step or token budget.

### How you will use this

- In Claude Code: define custom subagents as Markdown files in `.claude/agents/` (project) or `~/.claude/agents/` (personal); Claude picks one based on its `description`, or you name it.
- On the Messages API: give the orchestrator a `delegate` tool whose code runs a separate agent loop with its own `messages` list and returns only the final text.
- For research or reviews across many independent areas: fan out several workers in parallel, then merge.
- Always log tokens per agent and compare against a single-agent version on the same evaluation before keeping a multi-agent design.

## Core idea

### The problem: one context gets crowded

An agent's context window holds everything it has seen: instructions, tool calls, file contents, search results. On a big task (say, "find every place we call the payments API and assess the risk of upgrading it"), a single agent fills its context with hundreds of lines of exploration it no longer needs. That causes three problems:

- **Cost**: every later step resends that history.
- **Quality**: the important facts are buried in noise; models reason better with focused context.
- **Limits**: eventually the window fills and history must be compacted or dropped.

### The idea: delegate with a fresh context

```mermaid
sequenceDiagram
  participant M as Main agent
  participant S as Subagent
  participant T as Tools
  M->>S: task brief (goal, scope, output format)
  S->>T: read files, search, run commands
  T-->>S: lots of raw output
  S->>T: more exploration
  T-->>S: more output
  S-->>M: short structured summary
  Note over M: main context grows only by the brief and the summary
```

The subagent starts with nothing but the **brief** you give it. All its intermediate work stays in its own context and disappears when it finishes. The main agent receives a compact result, like a manager receiving a one-page report instead of the analyst's entire notebook. This is **context isolation**.

### Key terms

| Term | Meaning |
| --- | --- |
| **Orchestrator** (lead, main agent) | Plans the work, writes briefs, launches subagents, combines results. |
| **Subagent** (worker) | Runs its own agent loop on one sub-task with its own context and tools. |
| **Brief** | The task description sent to a subagent: goal, scope, constraints, expected output format. |
| **Fan-out / fan-in** | Launching several subagents in parallel, then gathering and merging their results. |
| **Hand-off loss** | Detail that doesn't make it into a summary and is invisible to the orchestrator. |

### What subagents are good for

1. **Read-heavy exploration**: searching a codebase, reading many documents, scanning logs. The noise stays in the subagent.
2. **Parallel independent work**: research five competitors, review five modules, test five hypotheses at once. Wall-clock time drops.
3. **Specialisation**: a code-review subagent with a strict checklist and read-only tools; a documentation subagent with a style guide. Each has a focused system prompt.
4. **Cost tiering**: run simple workers on a cheaper, faster model (such as Claude Haiku 5.5 or Sonnet 5.5) while the orchestrator uses a stronger one.
5. **Least privilege**: a subagent that only needs to read gets no write or shell tools.

### What they are bad for

- **Tightly coupled work**: if sub-tasks constantly need each other's details, the summaries lose exactly what matters. Keep such work in one agent.
- **Tiny tasks**: launching a subagent to read one short file costs more (a new prompt, tool definitions, a summary) than doing it inline.
- **Parallel writers on shared state**: two subagents editing the same files or records conflict. Parallelise reading; serialise writing, or give each writer its own area.
- **Tasks where the orchestrator must see raw evidence** to make the next decision.

### Designing a good subagent

- **Clear trigger description**: in systems that pick subagents automatically (like Claude Code), the description says *when* to use it.
- **Complete brief**: the subagent knows nothing of the main conversation. Include the goal, relevant paths or IDs, constraints and what "done" means.
- **Structured output format**: ask for a fixed shape (findings, evidence with file and line, confidence, open questions) so the orchestrator can merge results reliably.
- **Obstacle reporting**: tell it to report what it could not do ("file X not found", "tests require network") instead of guessing or silently skipping.
- **Limited tools**: only what the job needs.
- **Bounded effort**: a step or token budget, and lower effort settings for simple workers.

### Orchestration shapes

```mermaid
flowchart TD
  U["User goal"] --> O["Orchestrator: plan"]
  O --> A["Subagent: area A"]
  O --> B["Subagent: area B"]
  O --> C["Subagent: area C"]
  A --> R["Orchestrator: merge and decide"]
  B --> R
  C --> R
  R -->|"gaps found"| D["Follow-up subagent"]
  D --> R
  R --> F["Final answer"]
```

This is the orchestrator-workers pattern from [[agent-patterns]], where each worker is a full agent with tools. Variants: **sequential delegation** (explore, then plan, then implement, each in a fresh context), **parallel fan-out** (as above), and **review subagents** that check another agent's output with fresh eyes, which helps because they don't share its assumptions.

### The cost trade-off

Multi-agent systems spend many more tokens than a single agent: every subagent has its own system prompt, tool definitions and exploration. Anthropic reported that in its multi-agent research system, agents used roughly 4 times the tokens of a chat interaction and multi-agent setups roughly 15 times (2025 figures for that system, not a general law). In exchange they finished broad research tasks faster and better. So the rule is about value: use multi-agent designs where the task is broad, parallel and valuable enough to justify the spend, and measure it with evals (see [[evals]]).

| | Single agent | Orchestrator + subagents |
| --- | --- | --- |
| Total tokens | Lower | Higher (often several times) |
| Wall-clock time on broad tasks | Longer (sequential) | Shorter (parallel) |
| Main context cleanliness | Gets crowded | Stays focused |
| Debugging | One transcript | Several transcripts plus hand-offs |
| Risk | Context overflow | Hand-off loss, conflicting work |

### Where you meet subagents with Claude

- **Claude Code**: built-in subagents (for example for exploring a codebase) plus custom ones you define as Markdown files in `.claude/agents/` (project) or `~/.claude/agents/` (personal). Claude delegates to them automatically based on their description, or when you ask by name.
- **Claude Agent SDK**: the same harness as a library; you can define subagents programmatically for your own agents.
- **Messages API**: you build it yourself: a `delegate` tool whose implementation runs a separate agent loop with its own `messages` list (example 2 below).
- **Claude Managed Agents** (beta): an agent can be configured with a roster of other agents and multi-agent workflows run by Anthropic's platform.

## Example

### 1. A custom subagent in Claude Code

Create `.claude/agents/test-runner.md` in your project:

```markdown
---
name: test-runner
description: Runs the test suite and diagnoses failures. Use after code changes or when the user asks why tests fail.
tools: Read, Grep, Glob, Bash
model: haiku
---

You are a test diagnostician. Your job:

1. Run the project's tests (look for `pytest`, `npm test` or a Makefile target).
2. For each failure, find the relevant source and test lines.
3. Do NOT edit any files.

Reply in exactly this format:

## Result
PASS or FAIL, with counts.

## Failures
- test name | file:line | one-sentence likely cause

## Obstacles
Anything you could not do (missing dependencies, network needed). Write "none" if none.
```

Then in Claude Code:

```text
> Use the test-runner subagent to check the payments module.
```

Example result returned to the main conversation:

```text
## Result
FAIL: 41 passed, 2 failed.
## Failures
- test_refund_partial | payments/test_refund.py:88 | rounding uses float instead of Decimal
- test_currency_eur | payments/test_fx.py:31 | fixture rate table missing EUR
## Obstacles
none
```

The main session never sees the hundreds of lines of test output; only this summary enters its context. `tools` limits the subagent to reading and running commands, and `model: haiku` keeps it cheap.

### 2. Subagents on the Messages API: a `delegate` tool

Setup: `pip install anthropic`, then `ant auth login` (or set `ANTHROPIC_API_KEY`).

```python
import anthropic

client = anthropic.Anthropic()

LIBRARY = {  # stand-in for a big document store the worker searches
    "q3_sales.txt": "Q3 revenue 4.2M, up 12%. EMEA grew 30%, APAC flat. Churn rose to 3.1%.",
    "q3_support.txt": "Ticket volume +40% after the September release. Top issue: login timeouts.",
    "q3_hiring.txt": "Hired 14 engineers, 2 support staff. Support team is understaffed per survey.",
}

worker_tools = [
    {"name": "list_docs", "description": "List document names.", "input_schema": {"type": "object", "properties": {}}},
    {"name": "read_doc", "description": "Read one document by name.",
     "input_schema": {"type": "object", "properties": {"name": {"type": "string"}}, "required": ["name"]}},
]

def run_worker(brief: str, max_steps: int = 10) -> str:
    """A subagent: fresh messages list, own tools, cheaper model, returns only its summary."""
    messages = [{"role": "user", "content": brief}]
    for _ in range(max_steps):
        r = client.messages.create(
            model="claude-haiku-5-5", max_tokens=4000, tools=worker_tools, messages=messages,
            system="You are a research worker. Investigate with tools, then reply with at most 5 bullet findings and an 'Obstacles:' line.",
        )
        messages.append({"role": "assistant", "content": r.content})
        if r.stop_reason != "tool_use":
            return "".join(b.text for b in r.content if b.type == "text")
        results = []
        for b in r.content:
            if b.type == "tool_use":
                out = ", ".join(LIBRARY) if b.name == "list_docs" else LIBRARY.get(b.input["name"], "not found")
                results.append({"type": "tool_result", "tool_use_id": b.id, "content": out})
        messages.append({"role": "user", "content": results})
    return "Obstacles: worker hit its step limit."

delegate_tool = [{
    "name": "delegate",
    "description": ("Hand a self-contained research sub-task to a worker with its own context and "
                    "document tools. The worker knows nothing else, so the brief must include the goal, "
                    "scope and desired output. Returns the worker's short summary."),
    "input_schema": {"type": "object", "properties": {"brief": {"type": "string"}}, "required": ["brief"]},
}]

messages = [{"role": "user", "content": "Why might customer churn have risen in Q3? Use workers for document research."}]
while True:
    r = client.messages.create(model="claude-opus-5-5", max_tokens=8000, tools=delegate_tool, messages=messages)
    messages.append({"role": "assistant", "content": r.content})
    if r.stop_reason != "tool_use":
        break
    results = []
    for b in r.content:
        if b.type == "tool_use":
            print("BRIEF:", b.input["brief"][:90], "...")
            results.append({"type": "tool_result", "tool_use_id": b.id, "content": run_worker(b.input["brief"])})
    messages.append({"role": "user", "content": results})

print("".join(b.text for b in r.content if b.type == "text"))
```

Example output:

```text
BRIEF: Read all Q3 documents and list every fact related to customer satisfaction, support load ...
Churn rose to 3.1% in Q3, most likely linked to the September release: support tickets jumped 40%, led by login timeouts, while the support team was understaffed (only 2 hires). Recommendation: fix login timeouts first and add support capacity.
```

The orchestrator's context contains only its own reasoning, the brief and a 5-bullet summary, never the raw documents.

### 3. Parallel fan-out and measuring the token cost

```python
import asyncio
import anthropic

aclient = anthropic.AsyncAnthropic()

async def sub(brief: str):
    r = await aclient.messages.create(
        model="claude-haiku-5-5", max_tokens=2000,
        system="Answer in 3 bullets, then 'Confidence: low/medium/high'.",
        messages=[{"role": "user", "content": brief}],
    )
    text = "".join(b.text for b in r.content if b.type == "text")
    return text, r.usage.input_tokens + r.usage.output_tokens

async def main():
    angles = ["pricing strategy", "developer experience", "security posture"]
    briefs = [f"Assess a SaaS product launching an API platform from the angle of {a}. "
              "Assume a small team of 10 engineers." for a in angles]
    results = await asyncio.gather(*(sub(b) for b in briefs))      # fan-out: run in parallel

    merged = "\n\n".join(f"### {a}\n{t}" for a, (t, _) in zip(angles, results))
    worker_tokens = sum(n for _, n in results)

    final = await aclient.messages.create(                          # fan-in: orchestrator merges
        model="claude-opus-5-5", max_tokens=4000,
        messages=[{"role": "user", "content": f"Combine into a 5-point launch plan:\n\n{merged}"}],
    )
    lead_tokens = final.usage.input_tokens + final.usage.output_tokens
    print("".join(b.text for b in final.content if b.type == "text")[:200], "...")
    print(f"worker tokens={worker_tokens}  lead tokens={lead_tokens}  total={worker_tokens + lead_tokens}")

asyncio.run(main())
```

Example output:

```text
1. Launch with a generous free tier and usage-based pricing above it ...
worker tokens=2950  lead tokens=1880  total=4830
```

Logging tokens per worker and for the lead lets you compare against a single-agent version on the same eval and decide whether the parallelism is worth it.

## Pitfalls

- **Thin briefs.** "Look into the bug" gives a subagent nothing; it doesn't share your context. Include goal, scope, relevant paths, constraints and the output format.
- **Unstructured results.** Free-form essays from five workers are hard to merge. Specify a format with findings, evidence and confidence.
- **Silent failure.** Without an "Obstacles" section, workers guess or skip. Ask them to report what blocked them.
- **Delegating everything.** Subagents for trivial tasks add latency and tokens. Delegate big, separable, noisy tasks.
- **Parallel writers.** Two subagents editing the same files create conflicts. Parallelise reads, serialise writes, or partition ownership.
- **Over-trusting summaries.** Key details can be lost at hand-off. For high-stakes decisions, ask for evidence (file and line, quotes) or spot-check.
- **Too many tools for workers.** Give each subagent the least privilege it needs; a reviewer should not be able to deploy.
- **Not measuring cost.** Multi-agent runs can use several times the tokens. Track tokens per agent and compare quality against a single-agent baseline.

> **Note:** A subagent's value is context isolation: the messy work happens in a fresh context and only a compact, structured result comes back. Write complete briefs, demand structured output with obstacles, and use subagents only where the separation is worth the extra tokens.

## Revision questions

<details>
<summary>What is context isolation, and why does it help the main agent?</summary>

Each subagent runs in its own fresh context window; its exploration never enters the main agent's context. The main agent receives only a summary, so its context stays small, cheap and focused on decisions.

</details>

<details>
<summary>List three things a good subagent brief must contain.</summary>

The goal, the scope and relevant inputs (paths, IDs, constraints), and the expected output format, ideally including a section for obstacles.

</details>

<details>
<summary>Why do multi-agent systems usually cost more tokens than a single agent?</summary>

Each subagent has its own system prompt, tool definitions and exploration history, and the orchestrator also spends tokens planning and merging. Work that would share one context is spread across many.

</details>

<details>
<summary>What would happen if two parallel subagents were both told to refactor the same module?</summary>

Their edits would conflict or overwrite each other, because neither sees the other's changes. Split ownership by area or run writers sequentially.

</details>

<details>
<summary>When should you not use a subagent?</summary>

For tiny tasks, tightly coupled work where details must be shared continuously, or when the orchestrator needs to see raw evidence to make the next decision.

</details>

<details>
<summary>How do you restrict what a Claude Code subagent can do?</summary>

List only the needed tools in the `tools` field of its frontmatter (for example `Read, Grep, Glob`), and state constraints such as "do not edit files" in its system prompt. You can also pick a cheaper `model`.

</details>

<details>
<summary>Practical: make example 2 run two workers in parallel.</summary>

Tell the orchestrator it may call `delegate` several times in one turn, then execute the `tool_use` blocks concurrently (for example with `concurrent.futures.ThreadPoolExecutor` around `run_worker`) and return all `tool_result` blocks together in one user message.

</details>

## Related

- [[agents]]
- [[agent-patterns]]
- [[claude-code]]
- [[tool-use]]
- [[agent-skills]]
- [[evals]]
