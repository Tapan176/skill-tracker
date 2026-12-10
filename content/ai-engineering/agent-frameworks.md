---
title: "Agent frameworks and when to skip them"
summary: "What agent frameworks give you (loops, tools, state, tracing), a tour of the Claude Agent SDK, LangChain and LangGraph, LlamaIndex, the OpenAI Agents SDK and CrewAI, and a practical rule for choosing a framework or writing plain code."
parent: agents
order: 60
level: intermediate
tags: [ai-engineering, agents, frameworks, langgraph]
updated: 2026-12-09
sources:
  - https://code.claude.com/docs/en/agent-sdk/overview
  - https://code.claude.com/docs/en/agent-sdk/quickstart
  - https://www.anthropic.com/engineering/building-effective-agents
  - https://langchain-ai.github.io/langgraph/
  - https://docs.llamaindex.ai/
  - https://openai.github.io/openai-agents-python/
  - https://docs.crewai.com/
---

## TL;DR

An **agent framework** is a library that packages the repetitive parts of building an agent: the tool-calling loop, tool definitions, conversation state, retries, tracing and multi-agent coordination. Good ones save time on long-running or multi-step systems, and bad fits add layers you must debug through. Start with plain API calls to learn the loop ([[agents]], [[tool-use]]), then adopt a framework only when it removes real work: the **Claude Agent SDK** when you want Claude Code's agent harness as a library, **LangGraph** for explicit stateful graphs, **LlamaIndex** for data-heavy retrieval agents, the **OpenAI Agents SDK** and **CrewAI** for their styles of handoffs and role-based teams.

## Explained simply

### The problem, before any jargon

An **agent** is a program where a language model works in a loop: it reads the task, decides to use a **tool** (a function you provide, such as "get the weather" or "read a file"), your code runs that tool and hands back the result, and the model decides what to do next, until it can answer. Writing that loop once is easy. But as soon as an agent does real work, the same chores pile up: describing tools to the model, limiting how many steps it may take, saving progress so a run can pause for a human and resume tomorrow, recording every call so you can debug it, and coordinating several agents.

An **agent framework** is a library that packages those chores. The catch is that every layer it adds is a layer you have to understand when something goes wrong. So the real question this topic answers is not "which framework is best?" but "do I need one at all, and if so, which kind?"

### The picture to keep in your head

Think of building a house.

- **Plain code** is building with a hammer and nails, straight on the model provider's API. You see every board. For a shed, it is the fastest and cheapest way.
- A **framework** is a prefabricated kit: walls and roof already assembled. For a big house it saves months, but you follow its floor plan, and when a pipe leaks you must understand its walls to find the leak.

The kits on the market differ in what they pre-build:

- The **Claude Agent SDK** lends you the complete workshop behind Claude Code (Anthropic's coding agent) as a library: the loop, ready-made tools for reading and editing files, running shell commands and searching, plus **permissions** (which tools may run without asking) and **hooks** (your code that runs before or after each tool call to log or block it). It works with Claude models only.
- **LangGraph** is a detailed blueprint. You draw the agent as a **graph**: **nodes** are steps (call the model, run a tool), **edges** connect them, and a **conditional edge** picks the next step based on the current **state** (the shared data flowing through). A **checkpointer** saves the state after every step, like a site logbook, so the crew can leave and come back. **LangChain** is its companion catalogue of connectors to models, document loaders and databases.
- **LlamaIndex** is a master librarian: strongest when the job is loading, splitting and searching your documents.
- The **OpenAI Agents SDK** is a small kit built around **handoffs** (one agent passes the conversation to another) and **guardrails** (checks that can stop a run).
- **CrewAI** is a staffing agency: you list job titles like "researcher" and "writer", and it role-plays a team.

Where the house analogy breaks: no kit supplies the parts that actually decide whether an agent works. Good prompts, well-designed tools and **evals** (tests that score the agent's output) are always your job.

### Step by step: the loop a framework would hide

Here is what happens when a plain-code agent with one tool, `get_weather(city)`, is asked: "Which is warmer right now, Paris or Rome?" The code allows at most 6 steps.

1. **Step 1.** Your code sends the question plus a description of `get_weather` (its name, what it does, and that it takes a `city` string). The model replies with two tool requests: `get_weather("Paris")` and `get_weather("Rome")`. Its **stop reason** is `tool_use`, meaning "I am waiting for tool results".
2. Your code appends the model's reply to the message list, runs both functions, and gets `"18C, cloudy"` and `"24C, sunny"`.
3. Your code appends those as **tool results**, each tagged with the ID of the request it answers.
4. **Step 2.** Your code sends the whole list again. The model now has what it needs and replies with text. The stop reason is no longer `tool_use`, so the loop ends.
5. Output: "Rome is warmer right now: 24C and sunny, compared with 18C and cloudy in Paris."

| Step | Sent to model | Model replies | Stop reason |
| --- | --- | --- | --- |
| 1 | question + tool description | two weather requests | tool_use |
| 2 | question, requests, two results | final answer | end of turn |

That is the entire skeleton: about 25 lines of code. Every framework wraps exactly this loop. What it adds is around the loop: saved state, retries, tracing, approvals and ready-made tools.

### What the same job looks like with a framework

With the Claude Agent SDK you call `query()` with a prompt like "Review utils.py for bugs that would cause crashes. Fix any issues you find", allow the `Read` and `Glob` tools, and set the permission mode to auto-approve edits. The SDK reads the file, notices a division that crashes on an empty list, edits the file to add a guard, and streams each step back to you. You wrote no loop and no file tools.

With LangGraph you might draw three nodes: `classify` (ask the model whether a message is low or high urgency), `quick_reply` and `escalate`. A conditional edge sends "My payment failed and my site is down!" to `escalate` and "Do you have a dark mode?" to `quick_reply`. The value is that the flow is explicit, auditable and can pause and resume.

### When to skip the framework

Anthropic's own guidance on building agents is to start with direct API calls, because many patterns take only a few lines, and frameworks can hide the prompts and responses you need to see when debugging. Plain code is usually better when:

- the task is one call or a fixed sequence of steps, not an open loop;
- you have one agent and only a handful of tools;
- you need to tune every prompt, or cost and speed matter a lot.

A framework earns its place when you need state that survives hours or crashes, tracing across many steps and people, many integrations, or a ready-made file-and-shell harness.

### How you will use this

- Build your first agent by hand so you know what any framework is doing underneath.
- When you catch yourself hand-writing persistence, approvals, tracing and subagents, that is the moment to adopt one.
- Keep tool functions, prompts and evals in your own plain files, so switching frameworks is a day of work, not a rewrite. Exposing tools through **MCP** (a standard protocol for tools) makes them usable from many frameworks.
- Turn on tracing and read the real requests: some frameworks add hidden prompts and extra calls that raise cost.
- Pin library versions; agent frameworks rename things often (examples here follow the docs as of December 2026).

## Core idea

### What a framework actually gives you

Strip away the branding and every agent has the same skeleton, covered in [[agents]]: call the model, run the tools it asks for, append results, repeat until done. A framework wraps some or all of these concerns:

| Concern | What you would otherwise write |
| --- | --- |
| **Agent loop** | A `while` loop checking `stop_reason`, with step limits. |
| **Tool abstraction** | JSON schemas for tools, argument validation, running functions and turning exceptions into error results. |
| **State and memory** | Message history, scratchpads, checkpoints so a run can pause and resume (see [[agent-memory-context]]). |
| **Control flow** | Branches, loops, parallel steps, human approval pauses. |
| **Multi-agent coordination** | Handoffs between agents, routers, orchestrator-worker patterns ([[subagents]], [[agent-patterns]]). |
| **Observability** | Tracing every model call and tool call, replaying runs. |
| **Integrations** | Ready-made connectors for vector stores, document loaders, model providers and MCP servers ([[mcp]]). |
| **Built-in tools** | File editing, shell, web search, ready to use. |

What a framework does **not** give you: a good prompt, good tools, good evals or a solution to an unclear task. Those decide whether an agent works.

### The tour

#### Claude Agent SDK

The **Claude Agent SDK** (Python package `claude-agent-sdk`, TypeScript package `@anthropic-ai/claude-agent-sdk`) gives you the same agent loop, built-in tools and context management that power Claude Code, as a library. Per the docs it bundles a native Claude Code binary and exposes:

- **Built-in tools**: read, write and edit files, run shell commands, search the codebase and the web.
- **Permissions**: pre-approve tools with `allowed_tools` and choose a `permission_mode` such as `acceptEdits`.
- **Hooks**: your code runs at points in the lifecycle (before a tool call, after it) to log, block or modify actions.
- **Subagents**: spawn specialised agents with their own context ([[subagents]]).
- **MCP**: connect external tools and data ([[mcp]]).
- **Sessions**: keep context across calls, resume or fork later.
- **Skills, commands and project memory** loaded from `.claude/` ([[agent-skills]], [[claude-code]]).

You call `query()` with a prompt and options and iterate over a stream of messages as Claude works. It is the best fit when your agent looks like a coding or file-and-shell agent, or you want Claude Code's behaviour inside your own product. It only works with Claude models (through the Claude API, Amazon Bedrock, Google Cloud or Microsoft Foundry credentials). Note that you operate the process yourself. If you instead want Anthropic to host the loop and sandbox, that is **Claude Managed Agents**, covered in [[agents]].

Below the SDK sits the plain **Claude API tool runner** (a beta helper in the client SDKs): you write tool functions, it runs the loop, and you stay in plain API territory with no extra framework.

#### LangChain and LangGraph

**LangChain** is a large toolkit of components: model wrappers for many providers, prompt templates, document loaders, vector-store connectors and chains. It is useful as a catalogue of integrations. Its agent helpers are built on **LangGraph**, a lower-level library for building agents as **graphs**:

- **State**: a typed object (often a dict or `TypedDict`) that flows through the graph.
- **Nodes**: functions that read the state and return updates (call the model, run tools, validate).
- **Edges**: connections between nodes, including **conditional edges** that choose the next node from the state (for example "if the model asked for a tool, go to the tool node, else finish").
- **Checkpointing**: save the state after every step to a store, so you can pause for human approval, recover from crashes and "time-travel" to earlier states.
- **Streaming and tracing** through the companion LangSmith service.

LangGraph is a good fit when you need explicit, auditable control flow, long-running workflows with persistence and human approvals, or complex multi-step graphs. Its learning curve is steeper than a plain loop. LangChain's high-level APIs and names have changed several times, so pin versions and read the docs for the one you install.

#### LlamaIndex

**LlamaIndex** started as a framework for connecting LLMs to your data: loaders for many file types, parsers, chunking, indexes, retrievers and query engines. It also has an agent layer and a **workflows** system (event-driven steps). Choose it when the core of your application is data ingestion and retrieval ([[rag]]), such as document parsing, hybrid search and agentic RAG over many sources.

#### OpenAI Agents SDK

The **OpenAI Agents SDK** (Python package `openai-agents`) is a small library built around a few primitives: **agents** (instructions, tools, model), **handoffs** (one agent passes the conversation to another), **guardrails** (input and output checks that can stop a run) and built-in **tracing**. It is designed around OpenAI's APIs but supports other providers through adapters, including OpenAI-compatible endpoints. It is a good example of a minimal framework: very little ceremony between you and the model.

#### CrewAI

**CrewAI** organises multi-agent systems as a **crew** of role-playing agents (a "researcher", a "writer") with **tasks** and a process (sequential or hierarchical). It is quick to prototype team-like workflows and popular for demos. The role metaphor can hide what is actually being sent to the model, so inspect prompts and cost before trusting it with important work.

#### Others to know exist

**Microsoft AutoGen / Agent Framework** (conversational multi-agent), **Pydantic AI** (typed, validation-first agents), **Mastra** and the **Vercel AI SDK** (TypeScript), **Haystack** (pipelines), and **DSPy** (programmatic prompt optimisation). The landscape moves fast; judge each by the criteria below, not by popularity.

### Comparison

| Option | Core abstraction | Best at | Watch out for |
| --- | --- | --- | --- |
| Plain API code | Your own loop | Learning, control, small agents | You rebuild state, retries and tracing as you grow. |
| Claude Agent SDK | Claude Code harness as a library | File, shell and coding agents, permissions, hooks | Claude only; heavier than a simple loop. |
| LangGraph | State graph with checkpoints | Auditable, long-running, human-in-the-loop flows | Boilerplate and concepts to learn. |
| LlamaIndex | Data, indexes and retrievers | Document-heavy and RAG applications | Many layers for simple tasks. |
| OpenAI Agents SDK | Agents, handoffs, guardrails | Small multi-agent handoff designs | Designed around OpenAI first. |
| CrewAI | Crew of role agents and tasks | Fast multi-agent prototypes | Hidden prompts and cost. |

### When to write plain code instead

Anthropic's "Building effective agents" guidance is direct: start by using LLM APIs directly, because many patterns take a few lines of code, and frameworks add layers that obscure the prompts and responses and make debugging harder. If you do use a framework, make sure you understand what it sends to the model.

Prefer plain code when:

- The task is a single call or a fixed workflow ([[prompt-chaining]]) rather than a loop.
- You have fewer than about five tools and one agent.
- You need to see and tune every prompt, or you are optimising cost and latency.
- You cannot accept a large dependency, or the framework's version churn would hurt you.

Prefer a framework when:

- You need **durable state**: pause for a human for hours, resume after a crash.
- You need **observability and tracing** across many steps and teams.
- You are combining many integrations (vector stores, parsers, model providers).
- You want a **ready-made harness** (files, shell, permissions) instead of building one, which is the Claude Agent SDK case.
- Several developers need a shared structure for many agents.

```mermaid
flowchart TD
  A["Need an agent or workflow"] --> B["Single call or fixed steps?"]
  B -->|"yes"| P["Plain API code"]
  B -->|"no"| C["Mostly files, shell and code tasks?"]
  C -->|"yes"| S["Claude Agent SDK"]
  C -->|"no"| D["Need durable state, pauses, audit trail?"]
  D -->|"yes"| G["LangGraph or similar"]
  D -->|"no"| E["Mostly documents and retrieval?"]
  E -->|"yes"| L["LlamaIndex"]
  E -->|"no"| P2["Plain loop plus tool runner"]
```

### A portability habit

Whatever you choose, keep these in your own code, not buried in the framework: the **tool functions** (plain functions with docstrings), the **prompts** (in files you can read and version), the **eval suite** ([[evals]]) and the **business logic**. Then the framework is a thin shell you can swap, and migrating between SDKs is a day of work rather than a rewrite. **MCP** servers ([[mcp]]) are another portable layer: a tool exposed over MCP works with the Claude Agent SDK, many other frameworks and other clients.

## Example

Install per example as shown. APIs shift between versions; the snippets follow the current documentation as of December 2026, so verify against the docs of the version you install.

### 1. Claude Agent SDK: a file-fixing agent in about 20 lines

```bash
mkdir my-agent && cd my-agent
python3 -m venv .venv && source .venv/bin/activate
pip install claude-agent-sdk          # bundles the Claude Code binary
export ANTHROPIC_API_KEY=your-key     # the SDK reads the key from the environment

cat > utils.py <<'EOF'
def calculate_average(numbers):
    total = 0
    for num in numbers:
        total += num
    return total / len(numbers)
EOF
```

```python
# agent.py
import asyncio
from claude_agent_sdk import query, ClaudeAgentOptions, AssistantMessage, ResultMessage

async def main():
    async for message in query(                       # query() runs the whole agent loop
        prompt="Review utils.py for bugs that would cause crashes. Fix any issues you find.",
        options=ClaudeAgentOptions(
            allowed_tools=["Read", "Glob"],           # pre-approved without asking
            permission_mode="acceptEdits",            # auto-approve file edits
        ),
    ):
        if isinstance(message, AssistantMessage):
            for block in message.content:
                if hasattr(block, "text"):
                    print(block.text)                 # the model's reasoning
                elif hasattr(block, "name"):
                    print(f"Tool: {block.name}")      # which tool it called
        elif isinstance(message, ResultMessage):
            print(f"Done: {message.subtype}")

asyncio.run(main())
```

Run `python agent.py`. Expected output:

```text
Tool: Read
I see that calculate_average divides by len(numbers), which crashes on an empty list.
Tool: Edit
I added a guard that returns 0 for an empty list.
Done: success
```

Afterwards `utils.py` contains the fix. Note what you did not write: the loop, the file tools and the edit logic.

### 2. LangGraph: an explicit graph with a conditional edge

This graph classifies a message, then routes to either a quick reply node or an escalation node. It shows state, nodes and a conditional edge without tools.

```bash
pip install langgraph langchain-anthropic
```

```python
from typing import TypedDict
from langgraph.graph import StateGraph, START, END
from langchain_anthropic import ChatAnthropic

llm = ChatAnthropic(model="claude-haiku-5-5")           # reads ANTHROPIC_API_KEY

class State(TypedDict):                                  # the data that flows through the graph
    message: str
    urgency: str
    reply: str

def classify(state: State) -> dict:
    out = llm.invoke(f"Answer with exactly one word, low or high. How urgent is this?\n{state['message']}")
    return {"urgency": out.content.strip().lower()}      # nodes return partial state updates

def quick_reply(state: State) -> dict:
    return {"reply": llm.invoke(f"Write a friendly one-line reply to: {state['message']}").content}

def escalate(state: State) -> dict:
    return {"reply": "Escalated to a human agent."}      # no model call: a deterministic step

def route(state: State) -> str:                          # conditional edge: picks the next node name
    return "escalate" if "high" in state["urgency"] else "quick_reply"

g = StateGraph(State)
g.add_node("classify", classify)
g.add_node("quick_reply", quick_reply)
g.add_node("escalate", escalate)
g.add_edge(START, "classify")
g.add_conditional_edges("classify", route, ["quick_reply", "escalate"])
g.add_edge("quick_reply", END)
g.add_edge("escalate", END)
app = g.compile()                                        # add checkpointer=... here for persistence

print(app.invoke({"message": "My payment failed and my site is down!"})["reply"])
print(app.invoke({"message": "Do you have a dark mode?"})["reply"])
```

Expected output:

```text
Escalated to a human agent.
Thanks for asking! Dark mode is on our roadmap and we will let you know when it ships.
```

```mermaid
flowchart LR
  S["START"] --> C["classify"]
  C -->|"high"| E["escalate"]
  C -->|"low"| Q["quick_reply"]
  E --> F["END"]
  Q --> F
```

### 3. The same idea in plain code, with a step limit

Here is the minimal tool-using agent with the raw SDK. It is about as long as example 1 minus the convenience, and you can read every line:

```python
import anthropic

client = anthropic.Anthropic()

def get_weather(city: str) -> str:
    return {"Paris": "18C, cloudy", "Rome": "24C, sunny"}.get(city, "unknown")   # stand-in for a real API

tools = [{
    "name": "get_weather",
    "description": "Get the current weather for a city.",
    "input_schema": {"type": "object", "properties": {"city": {"type": "string"}}, "required": ["city"]},
}]

messages = [{"role": "user", "content": "Which is warmer right now, Paris or Rome?"}]
for step in range(6):                                      # hard step limit
    r = client.messages.create(model="claude-sonnet-5-5", max_tokens=1024, tools=tools, messages=messages)
    messages.append({"role": "assistant", "content": r.content})
    if r.stop_reason != "tool_use":
        print(next(b.text for b in r.content if b.type == "text"))
        break
    messages.append({"role": "user", "content": [         # one tool_result per tool_use block
        {"type": "tool_result", "tool_use_id": b.id, "content": get_weather(**b.input)}
        for b in r.content if b.type == "tool_use"
    ]})
```

Expected output:

```text
Rome is warmer right now: 24C and sunny, compared with 18C and cloudy in Paris.
```

A fair way to decide: build your task this way first. If you then find yourself adding persistence, tracing, approvals and subagents by hand, that is the moment to adopt a framework, and your tool functions and prompts carry over unchanged.

## Pitfalls

- **Adopting a framework before understanding the loop.** You will not know what is wrong when it misbehaves. Build one agent by hand first ([[agents]]).
- **Hidden prompts and extra calls.** Some frameworks add system prompts, retries or planning calls that raise cost and change behaviour. Turn on tracing and read the actual requests.
- **Version churn.** Agent libraries change names and APIs quickly. Pin versions, read the changelog before upgrades and keep an eval suite to catch regressions ([[evals]]).
- **Lock-in through your own code.** If tools, prompts and state logic are written in a framework's classes, you cannot leave. Keep tools as plain functions and prompts as plain files, and expose shared tools over MCP.
- **Over-engineering with multi-agent crews.** More agents mean more tokens, more failure modes and harder debugging. Use one agent with good tools until you have measured evidence that a team helps.
- **Giving the SDK's built-in tools too much power.** The Claude Agent SDK can run shell commands and edit files. Restrict `allowed_tools`, choose a conservative permission mode, use hooks for guardrails and run in a sandbox ([[agent-safety]]).
- **Assuming a framework is provider-neutral.** Features such as extended thinking, prompt caching or Claude-specific tools may work only partly through generic wrappers. Check that the features you depend on pass through.

> **Note:** The choice is not permanent. Keep the model-facing parts (tools, prompts, evals) portable and treat the framework as plumbing. Then switching later is cheap, and so is deciding that you did not need one.

## Revision questions

<details>
<summary>What do agent frameworks provide that a plain tool-use loop does not?</summary>

Packaged state and memory handling, checkpoints that let a run pause and resume, control-flow constructs, multi-agent handoffs, tracing, integrations and sometimes built-in tools. They do not provide good prompts, tools or evals.

</details>

<details>
<summary>What is the Claude Agent SDK and when is it a good fit?</summary>

It is the Claude Code agent loop, built-in tools (files, shell, search), permissions, hooks, subagents, MCP and sessions packaged as a Python and TypeScript library, called through `query()`. It suits file, shell and coding-style agents or products that want Claude Code behaviour, and it runs with Claude models.

</details>

<details>
<summary>Describe the main concepts of LangGraph.</summary>

A graph with shared **state**, **nodes** that are functions updating it, and **edges** between them, including conditional edges that pick the next node from the state. A **checkpointer** saves state at each step to allow human approval pauses, resuming and replay.

</details>

<details>
<summary>Give three situations where plain code is better than a framework.</summary>

A single call or fixed workflow, an agent with few tools where you want to see and tune every prompt, and cases where cost, latency or dependency size matter. Anthropic's guidance is to start with direct API calls because frameworks can obscure prompts and responses.

</details>

<details>
<summary>How can you keep your agent code portable across frameworks?</summary>

Keep tools as plain functions (or MCP servers), prompts in versioned files, business logic outside framework classes, and an eval suite that runs against the whole system. Then the framework only provides loop and state plumbing.

</details>

<details>
<summary>Why can multi-agent frameworks such as CrewAI cost more than a single agent?</summary>

Each agent has its own prompts and context, and agents pass long messages to one another, so total tokens and model calls multiply. Failure modes also multiply. Use multiple agents only when measurement shows a benefit.

</details>

## Related

- [[agents]] for the agent loop these frameworks wrap
- [[agent-patterns]] for workflow shapes you can build with or without a framework
- [[subagents]] for delegating to isolated contexts
- [[agent-memory-context]] for state and memory handling
- [[tool-use]] for the raw loop
- [[mcp]] for portable tools
- [[claude-code]] for the product the Agent SDK is built from
- [[rag]] for the retrieval side that LlamaIndex specialises in
