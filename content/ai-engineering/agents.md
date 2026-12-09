---
title: "Agentic AI"
summary: "What an AI agent is, how the agent loop works (think, act, observe), the parts every agent needs (tools, context, memory, stopping rules), how to build one with Claude, and how to decide when a simpler workflow is the better choice."
parent: null
order: 70
level: intermediate
tags: [agents]
updated: 2026-12-09
sources:
  - https://www.anthropic.com/engineering/building-effective-agents
  - https://academy.claude.com/courses/claude-platform-101
  - https://academy.claude.com/courses/building-with-the-claude-api
  - https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview
  - https://platform.claude.com/docs/en/build-with-claude/compaction
  - https://platform.claude.com/docs/en/build-with-claude/context-editing
  - https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool
  - https://platform.claude.com/docs/en/managed-agents/agent-setup
  - https://code.claude.com/docs/en/agent-sdk/overview
---

## TL;DR

An **agent** is an LLM running in a loop: it looks at the goal and what has happened so far, chooses an action (usually a tool call), sees the result, and repeats until it decides the job is done. Unlike a fixed **workflow**, where your code decides the steps, an agent decides its own steps, which makes it flexible for open-ended tasks but also slower, more expensive and harder to predict. Build agents from tool use plus a loop, give them good tools, clear goals, memory and hard limits, and use one only when a simpler single call or workflow can't do the job.

## Explained simply

### The problem, before any jargon

A large language model (**LLM**), on its own, does one thing: you send it text, it sends text back. That is enough for "summarise this email". It is not enough for "find out why the checkout tests fail and fix them". Nobody can write that answer in one go. You have to look at the tests, run them, read the error, open a file, change a line, run the tests again, and keep going until they pass. The number and order of steps depend on what you discover along the way.

An **agent** is the setup that lets a model work like that: it acts, looks at what happened, and decides what to do next, again and again, until the job is done. The catch is that every extra step costs time and money, and a model choosing its own steps is harder to predict. So the real skill is knowing when you need an agent and how to keep one under control.

### The picture to keep in your head

Think of hiring a capable new intern.

- A vending machine gives you one thing per button press. That is a **single LLM call**: one request, one answer.
- A recipe card the intern must follow step by step is a **workflow**: your code fixes the sequence (extract fields, validate, draft a reply), and the model may do some of the steps. Predictable and cheap, but stuck when something unexpected happens.
- Giving the intern a goal ("get the projector working") and letting them figure out the steps is an **agent**. The model, not your code, decides what to do next.
- The intern's toolbox is the set of **tools**: functions the model can ask your program to run (read a file, run a command, search the web). The room they work in is the **environment**: a sandbox, a container, a code repository.
- What the intern can hold in mind right now is the **context**: the instructions, the goal, the tool descriptions and everything that has happened so far. It has a size limit, the **context window**.
- A notebook they keep across days is **long-term memory**, such as a notes file listing what is done and what is next.
- The spending limit and "ask me before you throw anything away" rule are **guardrails**: a maximum number of steps, a token or money budget, and **human-in-the-loop** approval for risky actions.

Where the analogy breaks: a real intern remembers yesterday by default. A model remembers nothing between calls; your code resends the whole history every time.

### Step by step: one small agent run

The task: "What is the 30th Fibonacci number, and is it prime? Verify by running code." The agent has one tool, `run_python`, which runs a code snippet and returns its output. The loop in your program looks like this:

1. Put the goal in a list of messages.
2. Send the messages and tool descriptions to the model.
3. If the model's reply says `stop_reason == "tool_use"`, it is asking for a tool. Run it, append the model's request and the tool's output to the messages, and go back to step 2.
4. If not, the model is finished: print its text answer.
5. Never go round more than `max_steps` times (here, 8), no matter what the model says.

A trace of one run:

| Round | Messages sent | Model's reply | Your code does |
| --- | --- | --- | --- |
| 1 | goal | "run this code" (computes F(30) and tests primality); `stop_reason = tool_use` | runs it, gets `832040` and `False`, appends both |
| 2 | goal, tool request, tool result | "The 30th Fibonacci number is 832,040. It is not prime: it is even." `stop_reason = end_turn` | prints the answer, stops |

Things to notice:

- The model **chose** to compute instead of guessing from memory, then **observed** the result and **decided** it was done. That think, act, observe cycle is the **agent loop**.
- Round 2 resent everything from round 1. The messages list only grows, which is why long tasks need the context-saving tricks below.
- The step limit is enforced by a plain `for` loop in your code. A prompt saying "please stop after 8 steps" is not a limit.

### Should this be an agent at all?

Ask four questions. If any answer is no, use a single call or a workflow instead.

1. **Complexity**: is the task multi-step and hard to spell out in advance?
2. **Value**: is the result worth the extra time and tokens? An agent may make 20 to 100 model calls.
3. **Viability**: can the model actually do this kind of task well? Test it.
4. **Cost of error**: can mistakes be caught and undone (tests, review, a sandbox, a rollback)?

Debugging, research, data exploration and multi-file code changes usually pass. "Extract the title from this PDF" does not; it is a vending-machine job.

### Keeping a long run healthy

- **Trim tool output.** Return the first 100 lines or a summary, not a 5 MB log.
- **Clear and compress the history.** **Context editing** removes old tool results the model no longer needs. **Compaction** replaces earlier history with a shorter summary.
- **Delegate.** A **subagent** gets a big sub-task in a fresh context and hands back only a summary.
- **Keep notes.** A progress file ("done: A, B; next: C") lets the agent resume after compaction or a crash.
- **Plan and verify.** Agents do better when they write a checklist first and run a check (tests, a validator) before declaring success. Without a check, they often declare victory too early.

### Ways to build one with Claude

You can write the loop yourself with the Messages API (best for learning), let an SDK **tool runner** run the loop around your tool functions, use the **Claude Agent SDK** (the Claude Code harness as a library, with built-in file, shell and search tools), or use **Claude Managed Agents**, where Anthropic runs the loop and a sandbox for each session. Start manual, then move up to the highest-level option that fits.

### How you will use this

- Before building, run the four questions. Most features are better as a workflow.
- Give few, clear, powerful tools with good descriptions; 40 overlapping tools cause wrong choices.
- Enforce step, token and time limits in code, and require approval for deleting, spending or sending.
- Run tools in a sandbox with only the permissions the task needs, and treat anything the agent reads (web pages, files) as data that might contain hostile instructions.
- Log every step (tool, input, result size, tokens) so you can replay what happened.
- Judge an agent by its success rate over many runs, not one impressive demo.

## Core idea

### From a single call to an agent

There is a ladder of increasing autonomy:

| Level | Who decides the steps | Example |
| --- | --- | --- |
| **Single LLM call** | Nobody; one request, one answer. | Summarise this email. |
| **Workflow** | Your code, in a fixed path. Each step may be an LLM call. | Extract invoice fields, validate, then draft a reply. |
| **Agent** | The model, dynamically, using tools in a loop. | "Find why checkout tests fail and fix it." |

Anthropic's guidance (in "Building effective agents") draws exactly this line: **workflows** orchestrate LLMs and tools through predefined code paths; **agents** let the model direct its own process and tool use. Both are **agentic systems**; they suit different jobs. Common workflow shapes are covered in [[agent-patterns]].

### The agent loop

```mermaid
flowchart TD
  G["Goal + context"] --> T["Model thinks and picks next action"]
  T -->|"tool call"| A["Run tool in environment"]
  A --> O["Observe result"]
  O --> T
  T -->|"done or blocked"| F["Final answer or question to human"]
  T -.->|"limit reached"| S["Stop: budget, steps or time"]
```

In API terms this is the tool-use loop from [[tool-use]]: call the model; while `stop_reason == "tool_use"`, run the requested tools, append results, call again. What turns that loop into a useful agent is everything around it.

### The parts of an agent

**1. The model.** It plans, chooses tools, reads results and decides when to stop. Stronger models make better decisions over long tasks; effort settings trade depth for cost.

**2. Tools and the environment.** **Tools** are the agent's hands: read and write files, run shell commands, query databases, search the web, call internal APIs. The **environment** is where they act: a sandbox, a container, a repo. Good agent tools are few, powerful and well described; a `bash` tool in a sandbox can replace dozens of narrow tools.

**3. Context.** Everything the model sees on each step: system prompt, goal, tool definitions and the growing history of actions and results. The **context window** is finite, so long-running agents need **context management**:

| Technique | What it does |
| --- | --- |
| Trimming tool output | Tools return only what matters (first 100 lines, a summary). |
| **Context editing** | The API clears old tool results the model no longer needs. |
| **Compaction** | The API (or your code) summarises earlier history into a shorter block. |
| **Subagents** | Hand a big sub-task to a fresh context and get back only a summary (see [[subagents]]). |

**4. Memory.** **Short-term memory** is the context itself. **Long-term memory** persists across sessions: notes files, a database, or Claude's memory tool (a file-like store the model can read and write). Writing a progress file ("done: A, B; next: C; open questions") lets an agent resume after compaction or a restart.

**5. Planning.** For multi-step tasks, agents do better when they make a plan first (often a checklist or to-do list), update it as they go and verify results (run tests, re-read the output) before declaring success.

**6. Stopping and control.** Every agent needs hard limits outside the model: maximum steps, token or money budget, wall-clock time. It also needs **human-in-the-loop** checkpoints for risky actions (deleting data, spending money, sending messages) and a way to say "I am blocked" instead of guessing.

```mermaid
stateDiagram-v2
  [*] --> Planning
  Planning --> Acting
  Acting --> Observing
  Observing --> Acting: more work
  Observing --> Verifying: looks done
  Verifying --> Acting: check failed
  Verifying --> Done: check passed
  Acting --> WaitingForHuman: risky action
  WaitingForHuman --> Acting: approved
  Acting --> Stopped: budget hit
  Done --> [*]
  Stopped --> [*]
```

### When to build an agent (and when not)

Ask four questions. If any answer is "no", stay with a single call or a workflow:

1. **Complexity**: is the task multi-step and hard to specify in advance? ("Turn this design doc into a working pull request" yes; "extract the title from this PDF" no.)
2. **Value**: is the result worth the extra latency and tokens? An agent may make 20 to 100 model calls.
3. **Viability**: can the model actually do this kind of task well? Test it.
4. **Cost of error**: can mistakes be caught and undone (tests, review, sandbox, rollback)?

Workflows win when the steps are known: they are cheaper, faster, easier to test and to debug. Agents win when the path depends on what is discovered along the way: debugging, research, data exploration, multi-file code changes.

### Ways to build an agent with Claude

| Approach | You write | Who runs the loop and the compute |
| --- | --- | --- |
| Messages API, manual loop | The `while` loop and tools | You |
| SDK **tool runner** (beta) | Tool functions only | SDK runs the loop; you host |
| **Claude Agent SDK** | A prompt and options | The Claude Code harness as a library (built-in file, bash, search tools, subagents); you host |
| **Claude Managed Agents** (beta) | An agent configuration and your tool results | Anthropic runs the loop and a per-session sandbox container |

Start with the manual loop to understand it, then use the highest-level option that fits your control and hosting needs.

### Reliability habits

- **Clear goal and definition of done** in the system prompt, plus the constraints ("don't modify tests", "ask before deleting").
- **Verification**: give the agent a way to check its work (a test command, a validator), and ask it to use it.
- **Observability**: log every step (tool, input, result size, tokens) so you can replay what happened.
- **Least privilege**: give only the tools and permissions the task needs; run in a sandbox.
- **Evaluate outcomes**: measure task success rate across many runs, not one impressive demo (see [[evals]]).

## Example

Setup: `pip install anthropic`, then `ant auth login` (or set `ANTHROPIC_API_KEY`). These examples run tools on your machine, so run them in an empty scratch folder.

### 1. A minimal agent: loop, tools, step limit

```python
import subprocess
import sys
import anthropic

client = anthropic.Anthropic()

tools = [{
    "name": "run_python",
    "description": "Run a short Python snippet and return stdout and stderr. Use it to compute or check things instead of guessing.",
    "input_schema": {"type": "object", "properties": {"code": {"type": "string"}}, "required": ["code"]},
}]

def run_python(code: str) -> str:
    # Demo only: in real systems run untrusted code in a sandbox/container
    p = subprocess.run([sys.executable, "-c", code], capture_output=True, text=True, timeout=10)
    return (p.stdout + p.stderr)[-2000:]  # trim long output to protect the context window

def agent(goal: str, max_steps: int = 8) -> str:
    messages = [{"role": "user", "content": goal}]
    for step in range(max_steps):                       # hard limit outside the model
        r = client.messages.create(model="claude-opus-5-5", max_tokens=8000,
                                   tools=tools, messages=messages)
        messages.append({"role": "assistant", "content": r.content})
        if r.stop_reason != "tool_use":
            return "".join(b.text for b in r.content if b.type == "text")
        results = []
        for b in r.content:
            if b.type == "tool_use":
                out = run_python(**b.input)
                print(f"step {step}: ran code, got {out.strip()[:60]!r}")
                results.append({"type": "tool_result", "tool_use_id": b.id, "content": out})
        messages.append({"role": "user", "content": results})
    return "Stopped: step limit reached."

print(agent("What is the 30th Fibonacci number, and is it prime? Verify by running code."))
```

Example output:

```text
step 0: ran code, got '832040\nFalse'
The 30th Fibonacci number is 832,040 (with F(1) = F(2) = 1). It is not prime: it is even, so divisible by 2.
```

The model chose to compute instead of recalling, observed the result and stopped on its own.

### 2. Adding a plan and a memory file

Long tasks benefit from an explicit plan the agent maintains outside its context.

```python
import json, pathlib
import anthropic

client = anthropic.Anthropic()
NOTES = pathlib.Path("agent_notes.md")              # long-term memory that survives restarts

tools = [
    {"name": "read_notes", "description": "Read your progress notes (plan, done, next).",
     "input_schema": {"type": "object", "properties": {}}},
    {"name": "write_notes", "description": "Overwrite your progress notes. Keep a checklist with [x] for done items.",
     "input_schema": {"type": "object", "properties": {"text": {"type": "string"}}, "required": ["text"]}},
    {"name": "word_count", "description": "Count words in a text.",
     "input_schema": {"type": "object", "properties": {"text": {"type": "string"}}, "required": ["text"]}},
]

def run(name, args):
    if name == "read_notes":
        return NOTES.read_text() if NOTES.exists() else "(no notes yet)"
    if name == "write_notes":
        NOTES.write_text(args["text"]); return "saved"
    if name == "word_count":
        return str(len(args["text"].split()))

SYSTEM = ("You are a careful writing agent. First read your notes. If there is no plan, write one as a checklist. "
          "Update the notes after each step. Verify constraints with tools before finishing.")

messages = [{"role": "user", "content": "Write three taglines for a bike shop, each under 8 words."}]
for _ in range(15):
    r = client.messages.create(model="claude-opus-5-5", max_tokens=8000, system=SYSTEM,
                               tools=tools, messages=messages)
    messages.append({"role": "assistant", "content": r.content})
    if r.stop_reason != "tool_use":
        break
    messages.append({"role": "user", "content": [
        {"type": "tool_result", "tool_use_id": b.id, "content": run(b.name, b.input)}
        for b in r.content if b.type == "tool_use"]})

print("".join(b.text for b in r.content if b.type == "text"))
print("--- notes ---\n" + NOTES.read_text())
```

Example output:

```text
1. Ride further, smile wider. 2. Your wheels, our passion. 3. Tuned today, flying tomorrow.
--- notes ---
## Plan
- [x] Draft 5 tagline candidates
- [x] Check each is under 8 words with word_count
- [x] Pick the best 3
```

If the process crashed halfway, a restart would read the notes and continue instead of starting over.

### 3. Guardrails: approval for risky tools and a token budget

```python
import anthropic

client = anthropic.Anthropic()
RISKY = {"delete_file"}                                 # tools that need a human yes
TOKEN_BUDGET = 50_000

tools = [
    {"name": "list_files", "description": "List files in the scratch folder.",
     "input_schema": {"type": "object", "properties": {}}},
    {"name": "delete_file", "description": "Delete one file by name from the scratch folder.",
     "input_schema": {"type": "object", "properties": {"name": {"type": "string"}}, "required": ["name"]}},
]
files = {"old.log", "notes.txt", "tmp_1.cache"}

def execute(name, args):
    if name == "list_files":
        return ", ".join(sorted(files))
    if name == "delete_file":
        files.discard(args["name"]); return f"deleted {args['name']}"

messages = [{"role": "user", "content": "Clean up temporary and log files in the scratch folder."}]
spent = 0
while True:
    r = client.messages.create(model="claude-opus-5-5", max_tokens=8000, tools=tools, messages=messages)
    spent += r.usage.input_tokens + r.usage.output_tokens
    messages.append({"role": "assistant", "content": r.content})
    if r.stop_reason != "tool_use" or spent > TOKEN_BUDGET:
        break
    results = []
    for b in r.content:
        if b.type != "tool_use":
            continue
        if b.name in RISKY and input(f"Allow {b.name}({b.input})? [y/N] ").lower() != "y":
            results.append({"type": "tool_result", "tool_use_id": b.id,
                            "content": "Human denied this action.", "is_error": True})
            continue
        results.append({"type": "tool_result", "tool_use_id": b.id, "content": execute(b.name, b.input)})
    messages.append({"role": "user", "content": results})

print("".join(b.text for b in r.content if b.type == "text"))
print("remaining files:", sorted(files), "| tokens spent:", spent)
```

Example session:

```text
Allow delete_file({'name': 'old.log'})? [y/N] y
Allow delete_file({'name': 'tmp_1.cache'})? [y/N] y
I deleted old.log and tmp_1.cache. I kept notes.txt because it doesn't look temporary.
remaining files: ['notes.txt'] | tokens spent: 6120
```

## Pitfalls

- **Building an agent for a fixed process.** If you can write the steps down, a workflow is cheaper, faster and more reliable.
- **No hard limits.** Without step, token and time caps a confused agent can loop for a long time. Enforce limits in code, not just in the prompt.
- **Weak or too many tools.** Vague descriptions and 40 overlapping tools cause wrong choices. Offer fewer, clearer, more capable tools.
- **Flooding the context.** Dumping full logs or web pages into every step fills the window and degrades decisions. Trim results, use context editing, compaction or subagents.
- **No verification step.** Agents often declare success too early. Give them a way to test and require it.
- **Unsupervised destructive actions.** Require approval for irreversible or external actions, run in a sandbox and use least privilege.
- **Trusting content the agent reads.** Web pages and files can contain prompt injection. Treat tool results as data and keep permissions tight (see [[agent-safety]]).
- **Judging by one demo.** Agents are high-variance; measure success rate over many runs.

> **Note:** An agent is a model plus tools in a loop with guardrails. The model chooses the steps; your code enforces the limits, permissions and checks.

## Revision questions

<details>
<summary>What is the difference between a workflow and an agent?</summary>

In a workflow, your code defines the sequence of LLM calls and tool steps. In an agent, the model decides which actions to take and when to stop, by calling tools in a loop.

</details>

<details>
<summary>Describe the agent loop in API terms.</summary>

Call the Messages API with tools; while `stop_reason` is `tool_use`, execute the requested tools, append the assistant turn and the `tool_result` blocks, and call again; stop on `end_turn` or when a code-enforced limit is reached.

</details>

<details>
<summary>Name four questions to ask before choosing an agent over a workflow.</summary>

Is the task complex and hard to specify in advance? Is the outcome valuable enough for the extra cost and latency? Can the model do this task well? Can errors be caught and recovered from?

</details>

<details>
<summary>Why do long-running agents need context management, and name two techniques.</summary>

Each step adds tool calls and results, so the context fills up, gets expensive and degrades decisions. Techniques: trimming tool output, context editing (clearing old tool results), compaction (summarising history), notes files, and delegating to subagents.

</details>

<details>
<summary>What would happen if example 1 had no `max_steps`?</summary>

If the model kept calling tools (for example because a tool kept failing), the loop would never end and would keep spending tokens. Limits must be enforced in code.

</details>

<details>
<summary>Why give an agent a notes file in addition to its context?</summary>

The context is temporary and may be compacted or lost on restart. A notes file is long-term memory: it keeps the plan and progress so the agent can resume and stay on track.

</details>

<details>
<summary>Practical: add a verification tool to example 2.</summary>

Add a `check_taglines` tool that takes the list of taglines and returns which ones break the 8-word rule. Tell the agent in the system prompt that it must call it and get no failures before giving its final answer.

</details>

## Related

- [[agent-patterns]]
- [[subagents]]
- [[tool-use]]
- [[agent-safety]]
- [[evals]]
- [[claude-code]]
