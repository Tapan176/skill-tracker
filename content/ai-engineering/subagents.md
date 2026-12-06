---
title: "Subagents and multi-agent systems"
summary: "Delegating work from a main agent to subagents that run in their own fresh context windows: why context isolation helps, how orchestration and parallel fan-out work, how to define subagents in Claude Code and on the API, and the token-cost trade-offs."
parent: agents
order: 20
level: advanced
tags: [agents]
updated: 2026-12-06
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

## Explained simply

Imagine a detective solving a big case.

- Working alone, the detective's desk is soon buried under every receipt, phone record and witness statement. Finding the important clue gets harder every hour.
- Instead, the detective sends three assistants out: one to check phone records, one to interview neighbours, one to go through bank statements. Each gets a written brief: "Find any calls to the victim on 3 May; report numbers, times and anything odd, on one page; tell me if records are missing."
- Each assistant works in their own office with their own pile of paper (their own context). They come back with one page each.
- The detective's desk stays clear, the three jobs happen at the same time, and the cheaper junior assistant can handle the simple records search.

The catch: the assistants are paid too (more tokens), and if the clue was in a detail an assistant didn't think worth writing down, the detective never sees it (hand-off loss).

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
