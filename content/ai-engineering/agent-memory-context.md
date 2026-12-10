---
title: "Agent memory and context engineering"
summary: "How to decide what goes into a model's context and what to remember between sessions: short-term versus long-term memory, summarisation and compaction, the Claude memory tool and notes files, retrieval-based memory, and saving agent state."
parent: agents
order: 70
level: advanced
tags: [ai-engineering, agents, memory, context-engineering]
updated: 2026-12-09
sources:
  - https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents
  - https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool
  - https://platform.claude.com/docs/en/build-with-claude/compaction
  - https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand
  - https://platform.claude.com/docs/en/build-with-claude/context-editing
  - https://code.claude.com/docs/en/agent-sdk/sessions
---

## TL;DR

A model has no memory of its own: it only sees what is in its **context window** on this call. **Context engineering** is the craft of deciding what goes in that window at each step, so the model has what it needs and nothing that distracts it. For one session you manage **short-term memory** by trimming, summarising ("compacting") and clearing old tool results. For many sessions you add **long-term memory**: files, a database or Claude's memory tool that the agent reads and writes, plus retrieval to pull back only the relevant pieces. Anything you want to survive a crash must be saved as **state** outside the model.

## Explained simply

### The problem, before any jargon

A language model remembers nothing between calls. Each time your code calls it, the model sees only the text you send in that one request, and then forgets it. When a chatbot seems to "remember" what you said five minutes ago, that is your application sending the earlier messages again, every time.

This causes two opposite problems. In a long session, the re-sent pile keeps growing: every call costs more, runs slower, and the model gets distracted by old material. Across sessions, tomorrow the pile is empty, so the agent has forgotten everything it learned. This topic is about controlling both: what to keep in front of the model right now, and what to save for later.

### The picture to keep in your head

Picture a brilliant colleague who has no memory beyond the desk in front of them.

- **The desk is the context window.** The **context window** is everything the model sees in one call: instructions, tool descriptions, the conversation so far and the results of any tools it used. It has a size limit, and everything on it is read again at every step.
- **Choosing what goes on the desk is context engineering.** **Context engineering** means picking the smallest set of useful text that lets the model do the next step well.
- **Clutter makes the colleague worse.** As the desk fills with stale papers, work gets slower and sloppier. This drop in quality from too much irrelevant context is often called **context rot**.
- **The desk itself is short-term memory.** **Short-term memory** is the message history of the current session.
- **The filing cabinet next door is long-term memory.** **Long-term memory** is anything stored outside the model (files, a database) that survives after the session ends. Before a meeting, the colleague pulls the right folder; afterwards, they file anything new that matters.
- **A sticky note is state.** **State** is what you need to continue a half-finished job ("step 4 of 7, waiting for approval").

Where the analogy breaks: a real colleague remembers the morning; the model remembers literally nothing that is not on the desk for this call.

### Step by step: a trip planner that compacts

**Compaction** means replacing old messages with a short summary, so the desk stays small. Take a simple rule: keep the last 4 messages word for word (`KEEP_LAST = 4`), and compact whenever the history holds more than 10 messages (`MAX_TURNS = 10`). A user sends 7 questions, each producing one user message and one assistant reply.

| User question | Messages before the reply | What happens |
| --- | --- | --- |
| 1. "Trip to Japan in April" | 1 | Normal call |
| 2. "Budget is 3000 euros" | 3 | Normal call |
| 3. "I hate crowds" | 5 | Normal call |
| 4. "Suggest a city" | 7 | Normal call |
| 5. "How many days in Kyoto?" | 9 | Normal call |
| 6. "Add a day trip" | 11 | Over 10: compact |
| 7. "What was my budget again?" | 5 | Normal call, budget only in summary |

At question 6:

1. History holds 11 messages, which is more than 10, so compaction starts.
2. The oldest 7 messages (questions 1 to 3 with replies, plus question 4) go to a cheaper model with the instruction: "Keep decisions, constraints, names, numbers and open questions. Max 150 words."
3. The summary comes back, something like: "Japan in April, total budget 3,000 euros, dislikes crowds."
4. The 4 newest messages stay. The first of them is an assistant reply, and the conversation must start with a user message, so that reply is dropped too. 3 messages remain.
5. The summary goes into the system prompt (the standing instructions), and the call proceeds.

At question 7, the message "Budget is 3000 euros" is no longer on the desk. The model still answers "3,000 euros", because the summary kept it. If the summariser had not been told to keep numbers, this fact could have been lost. That is the main lesson: summaries are lossy, so you decide what they must preserve.

### Four ways to keep the desk tidy

From cheapest to most involved:

1. **Return less from tools.** A tool that reads a file can return the first 50 lines and a count instead of the whole file. The agent can ask for more.
2. **Clear old tool results.** Once a result has been used, it is dead weight. The Claude API's **context editing** feature can remove older tool results automatically, leaving a short placeholder.
3. **Compact.** Summarise older turns, as in the walkthrough. You can do it yourself with any model, or let the Claude API do it (its compaction feature is in beta as of December 2026, so check the docs for exact fields).
4. **Delegate to a subagent.** A **subagent** is a second model call with its own fresh desk. Send it to "search the code and report where X is defined", and take back only its two-line answer.

### Ways to build the filing cabinet

- **Plain files.** The agent reads and updates `NOTES.md` or `preferences.md`. Easy to read, edit and review. Claude Code's `CLAUDE.md` works this way.
- **The Claude memory tool.** A tool that gives Claude file commands (`view`, `create`, `str_replace`, `insert`, `delete`, `rename`) on a `/memories` folder. Your application does the actual storing, and must refuse any path outside that folder (such as `../`).
- **Retrieval.** When there are too many memories to read them all, store each with an **embedding** (a list of numbers capturing its meaning) and, at each turn, fetch only the few closest to the question. Asked about a snack for a dog walk, it pulls back "dog called Biscuit" and "allergic to peanuts" and skips the rest.
- **A normal database.** For structured data like profile fields, ordinary tables behind tools such as `get_user_preferences` beat fuzzy search.

### Why state and ordering matter

Long jobs crash. After each meaningful step, save state outside the program (history, plan, finished results), for example in a progress file or a resumable session.

Order also matters for cost. **Prompt caching** makes a repeated, unchanged start of the context much cheaper. So put stable things (instructions, tool definitions) first and changing things (retrieved memories, the latest question) last. Rewriting the middle every turn throws the cache away.

### How you will use this

- A long agent run gets slow or starts forgetting instructions: trim tool output, clear old results, then compact.
- The summary drops an ID or a number: tell the summariser exactly what to keep, and write critical facts to a notes file.
- Users complain the assistant forgets their preferences between sessions: add a profile file or the memory tool.
- Memories come from emails or web pages: treat them as untrusted, because stored text can come back later as a hidden instruction.
- A job runs for hours: write a progress file after every step so a crash costs minutes, not the whole run.

## Core idea

### The model is stateless

Every call to the Messages API is independent: the model knows only what you send in `system`, `messages` and `tools` (see [[messages-api-basics]]). "Memory" in a chat product is your application re-sending previous turns. That has three consequences:

1. The context window is finite (current Claude models have very large windows, but they are not infinite).
2. Every token you send costs money and time, and is **attended to** every step.
3. More context is not always better. As the window fills with stale or irrelevant text, answers get slower and less accurate. This effect is often called **context rot**.

So the question is never "how do I fit everything in?" but "what is the smallest set of high-signal tokens that lets the model do the next step well?". That is **context engineering**, the larger sibling of prompt engineering ([[prompt-engineering]]): prompts are one part of context, alongside tool definitions, retrieved documents, message history, notes and tool results.

### What lives in the context

| Layer | Examples | Lifetime |
| --- | --- | --- |
| **System prompt** | Role, rules, output format ([[system-prompts]]) | Whole session, cacheable |
| **Tool definitions** | Names, descriptions, schemas | Whole session, cacheable |
| **Loaded knowledge** | Project instructions, retrieved passages, skills ([[agent-skills]]) | Until removed |
| **Message history** | User turns, model replies, tool calls and tool results | Grows every step |
| **Scratch notes** | Plan, progress checklist | As long as you keep them |

In a long agent run, **tool results dominate**: a file read, a web page or a database dump can be thousands of tokens each, and the model rarely needs them again after using them.

### Short-term memory: managing one session

Short-term memory is the message history. Four techniques, from cheapest to most involved:

**1. Keep tool output small.** Return the first 50 lines, a count and a summary, not the entire file. Let the agent ask for more. Good tool design is the first and best context control ([[tool-use]]).

**2. Clear old tool results (context editing).** Once the agent has used a result, the raw output is dead weight. The Claude API's **context editing** feature can automatically clear older tool results (and thinking blocks) by rule, leaving a short placeholder, so the model still knows a call happened.

**3. Summarise or compact.** **Compaction** replaces old history with a summary. There are three ways to get it:

- **Server-side threshold compaction**: you configure the API to summarise automatically once the context passes a size, using the `context_management` request field with a compaction edit. The response includes a `compaction` block, and the API drops the messages before it on later calls.
- **Server-side on-demand compaction**: your code decides when. You send the history with `compaction={"type": "summarize"}` (in the SDK's beta namespace with the `compact-2026-09-04` beta header, per the docs). The response has `stop_reason: "compaction"` and a single `compaction` block with the summary and a `signature`; you then continue from that block instead of the old messages, resending it unchanged. You can pass your own `instructions` to steer what the summary keeps. Compaction is available on current Claude models; check the compaction docs for the exact support list and for threshold usage, as these beta details can change.
- **Do it yourself**: ask a model (often a cheaper one) to summarise the old turns, then replace them with the summary in your own message list. This works with any provider and gives full control.

A good summary keeps **decisions, constraints, open questions, file names and identifiers, and next steps**, and drops pleasantries and raw dumps. Claude Code itself does this when a conversation gets long (see [[claude-code]]).

**4. Offload to subagents.** Give a side task, such as "search the codebase and report where X is defined", to a fresh context, and take back only its short answer ([[subagents]]).

```mermaid
flowchart TD
  U["Context fills up"] --> A["Trim tool output at the source"]
  A --> B["Clear old tool results"]
  B --> C["Compact: summarise older turns"]
  C --> D["Delegate heavy work to subagents"]
  D --> E["Write key facts to notes or memory"]
  E --> F["Next step with a clean, small context"]
```

### Long-term memory: across sessions

**Long-term memory** is information that persists after the conversation ends: user preferences, project conventions, past decisions, learned lessons. The model cannot hold it, so you store it somewhere and bring back the relevant parts. Common types, borrowing words from psychology:

| Type | What it holds | Example |
| --- | --- | --- |
| **Semantic** | Facts | "The user's company uses PostgreSQL 16 and deploys on Fridays." |
| **Episodic** | Past events or experiences | "Last time the migration failed because of a lock; we fixed it by batching." |
| **Procedural** | How to do things | Instructions, checklists, skill files, system-prompt rules the agent refined. |

#### Pattern A: memory as files

The simplest and often best approach: the agent keeps Markdown or text files, such as `NOTES.md`, `progress.md`, `preferences.md`, reading them at the start of a session and updating them as it learns. Claude Code's `CLAUDE.md` files and the Agent SDK's loading of project memory from `.claude/` are this pattern. Benefits: transparent (you can read and edit it), diffable, no infrastructure.

#### Pattern B: the Claude memory tool

The Claude API's **memory tool** (tool type `memory_20250818`, name `memory`) gives Claude a file-like interface to a `/memories` directory. Claude issues commands: `view`, `create`, `str_replace`, `insert`, `delete` and `rename`. Crucially, **your application implements the storage**: the model only requests operations, and your handler maps `/memories` to a real folder, database or per-user bucket and must refuse any path outside it. The docs say no beta header is required for the tool itself. The Python SDK provides `BetaLocalFilesystemMemoryTool` (a ready-made local-folder version) and `BetaAbstractMemoryTool` to subclass for your own backend. Usually you tell Claude in the system prompt to check its memory directory before starting and record progress as it works.

The memory tool pairs naturally with context editing and compaction: as old tool results are cleared, Claude saves important facts to memory first, then recovers them later by viewing the files.

#### Pattern C: retrieval-based memory

When the memory store grows too large to read whole, treat it like a knowledge base ([[rag]]): store each memory as a small record with text, metadata (user, date, topic) and an **embedding** (a vector that captures meaning), then at each turn **retrieve** the top few relevant records and put them in context. Add:

- **Metadata filters** (this user only, last 90 days).
- **Recency and importance weighting**, so stale or trivial memories rank lower.
- **Write policy**: extract memories after a session (a model call that reads the transcript and emits "facts worth keeping"), deduplicate against existing ones and update or delete contradicted ones.
- **Reflection**: periodically merge many small memories into a summary.

Retrieval scales to thousands of memories but is less transparent than files, and retrieval misses (the right memory not retrieved) are silent failures. Many systems combine them: a small always-loaded profile file plus searchable archives.

#### Pattern D: structured memory in a database

For clearly structured data (user profile fields, order history, preferences), use ordinary tables and expose them through tools ("get_user_preferences", "save_preference"). Exact lookups beat fuzzy retrieval when the data has a schema.

### State persistence: surviving crashes and restarts

**State** is everything needed to continue a run: message history, current plan, the results of completed steps, tool outputs and pending approvals. Save it outside the process:

- **Sessions** in the Claude Agent SDK store the conversation so you can resume or fork it later with a session ID.
- **Checkpointers** in graph frameworks such as LangGraph save the state after every node ([[agent-frameworks]]).
- **Progress files**, such as `progress.md` or `feature_list.json`, let a fresh context pick up long-running work: finish a unit, record what is done and what is next, commit. For very long tasks, a recommended pattern is one "setup" session that creates the plan and tests, then repeated working sessions that each read the progress file, do one piece and update it.
- **Idempotent tools** and step IDs so a retry after a crash does not charge a card twice.

Treat state like any production data: version it, avoid storing secrets in it, and decide how long to keep it.

### Context caching and ordering

Prompt caching makes a stable prefix much cheaper on repeated calls ([[streaming-and-caching]]). Keep volatile things (timestamps, retrieved snippets, the latest user message) at the end, and stable things (system prompt, tool definitions, long documents) at the start. Rewriting history in the middle on every turn (for example, re-ordering memories) breaks the cache.

```mermaid
sequenceDiagram
  participant U as User
  participant A as Agent app
  participant M as Memory store
  participant C as Claude
  U->>A: new request
  A->>M: load profile and search relevant memories
  M-->>A: profile plus top matches
  A->>C: system, memories, history, request
  C-->>A: answer, maybe a memory write
  A->>M: save new or updated memory
  A-->>U: answer
```

## Example

Setup: `pip install anthropic`, `ANTHROPIC_API_KEY` set. Examples use current model IDs; check the models overview for newer ones.

### 1. A rolling summary you control (works with any model)

This keeps the last few turns verbatim and folds older turns into a running summary when the history grows too long.

```python
import anthropic

client = anthropic.Anthropic()
MODEL = "claude-sonnet-5-5"
KEEP_LAST = 4            # turns kept word-for-word
MAX_TURNS = 10           # compact when history exceeds this many messages

summary = ""             # running summary of everything older than KEEP_LAST
history = []             # recent messages

def compact():
    """Fold the oldest messages into the running summary using a cheap model."""
    global summary, history
    old, history = history[:-KEEP_LAST], history[-KEEP_LAST:]
    text = "\n".join(f"{m['role']}: {m['content']}" for m in old)
    r = client.messages.create(
        model="claude-haiku-5-5", max_tokens=600,
        messages=[{"role": "user", "content":
            "Update the summary with the new conversation. Keep decisions, constraints, names, "
            "numbers and open questions. Drop small talk. Max 150 words.\n\n"
            f"Current summary:\n{summary or '(none)'}\n\nNew conversation:\n{text}"}],
    )
    summary = r.content[0].text

def chat(user_text: str) -> str:
    history.append({"role": "user", "content": user_text})
    if len(history) > MAX_TURNS:
        compact()
        # history must start with a user turn
        while history and history[0]["role"] != "user":
            history.pop(0)
    system = "You are a helpful planner." + (f"\n\nSummary of earlier conversation:\n{summary}" if summary else "")
    r = client.messages.create(model=MODEL, max_tokens=500, system=system, messages=history)
    reply = r.content[0].text
    history.append({"role": "assistant", "content": reply})
    return reply

for q in ["I'm planning a trip to Japan in April.", "Budget is 3000 euros total.", "I hate crowds.",
          "Suggest a city.", "How many days in Kyoto?", "Add a day trip.", "What was my budget again?"]:
    print("Q:", q, "->", chat(q)[:70].replace("\n", " "))
print("--- summary ---\n" + summary)
```

Expected output (abridged):

```text
Q: What was my budget again? -> Your total budget is 3,000 euros for the whole trip.
--- summary ---
User plans a trip to Japan in April, total budget 3,000 euros, dislikes crowds. Suggested Kyoto, ...
```

The budget was preserved by the summary even after the original message left the window. If the summary prompt had not asked for "numbers and constraints", that fact could have been lost, which is why what you tell the summariser to keep matters.

### 2. Long-term memory with the Claude memory tool

The SDK's local-filesystem implementation stores memory under `./memory`. The tool runner handles the loop for you (a beta helper).

```python
import anthropic
from anthropic.tools import BetaLocalFilesystemMemoryTool

client = anthropic.Anthropic()
memory = BetaLocalFilesystemMemoryTool(base_path="./memory")   # maps /memories to ./memory

SYSTEM = ("Before answering, view the /memories directory and read relevant files. "
          "Save durable facts about the user (preferences, project details) to /memories as short Markdown files. "
          "Do not store secrets.")

def ask(text):
    runner = client.beta.messages.tool_runner(      # runs the tool loop until Claude is done
        model="claude-sonnet-5-5", max_tokens=1024, system=SYSTEM,
        messages=[{"role": "user", "content": text}],
        tools=[memory],
    )
    final = None
    for message in runner:                          # each iteration is one model response
        final = message
    return "".join(b.text for b in final.content if b.type == "text")

print(ask("Remember that I prefer TypeScript with strict mode, and that our API runs on Node 22."))
# Imagine a brand new process or a different day here: no history is carried over
print(ask("Write the signature of a function that fetches a user by id."))
```

Run it twice or in two processes. Expected output:

```text
Noted! I've saved your preferences: TypeScript with strict mode, Node 22 API.
async function getUserById(id: string): Promise<User | null>
```

Check the folder:

```bash
ls memory/ && cat memory/*.md
```

```text
preferences.md
# User preferences
- Prefers TypeScript with strict mode
- API runs on Node 22
```

The second call carried no conversation history, yet Claude used TypeScript, because it viewed `/memories` first. The handler never lets Claude leave the base folder, which is the safety property the docs require you to enforce in custom backends.

### 3. Retrieval-based memory with embeddings

This tiny version uses the `sentence-transformers` library locally (`pip install sentence-transformers numpy`) and a plain Python list as the store. Swap in a vector database as it grows.

```python
import numpy as np
import anthropic
from sentence_transformers import SentenceTransformer

embedder = SentenceTransformer("all-MiniLM-L6-v2")      # small local embedding model
client = anthropic.Anthropic()

store = []   # each item: {"text": ..., "vec": ...}

def remember(text: str):
    store.append({"text": text, "vec": embedder.encode(text, normalize_embeddings=True)})

def recall(query: str, k: int = 2):
    q = embedder.encode(query, normalize_embeddings=True)
    scored = sorted(store, key=lambda m: float(np.dot(q, m["vec"])), reverse=True)  # cosine similarity
    return [m["text"] for m in scored[:k]]

for fact in ["User is allergic to peanuts.", "User's dog is called Biscuit.",
             "User prefers vegetarian restaurants.", "User's flight to Berlin leaves on 4 May."]:
    remember(fact)

question = "Suggest a snack for my walk with my dog."
relevant = recall(question)                              # only the top matches enter the context
r = client.messages.create(
    model="claude-haiku-5-5", max_tokens=300,
    system="Known facts about the user:\n- " + "\n- ".join(relevant),
    messages=[{"role": "user", "content": question}],
)
print("retrieved:", relevant)
print(r.content[0].text)
```

Expected output:

```text
retrieved: ["User's dog is called Biscuit.", 'User is allergic to peanuts.']
For you and Biscuit: apple slices for you (no peanut butter!) and a few plain carrot sticks for Biscuit.
```

Only two of four memories were sent. With 10,000 memories the cost and the clutter would still stay constant, which is the point of retrieval. In production, add metadata filters per user, a policy for deleting stale facts and an evaluation for whether the right memory is retrieved ([[evals]]).

## Pitfalls

- **Stuffing everything into the context "just in case".** More tokens mean higher cost, latency and distraction. Load what the next step needs, and let the agent fetch more with tools.
- **Lossy summaries that drop key facts.** A generic "summarise this" can lose numbers, IDs and constraints. Tell the summariser exactly what to preserve, test with questions about early details, and keep important facts in notes as well.
- **Breaking the cache with a moving prefix.** Re-ordering or editing the early part of the context every turn voids prompt caching. Keep stable content first and append volatile content last.
- **Memory poisoning and prompt injection.** Anything written to memory from untrusted content (a web page, an email) can come back later as an instruction. Validate what gets stored, scope memories per user, keep memory out of the system-prompt position when unsure and review the store ([[agent-safety]]).
- **Storing sensitive data without a plan.** Memories can hold personal data. Do not store secrets, honour deletion requests, separate users and set retention rules.
- **Stale or contradictory memories.** "User lives in Paris" and later "User moved to Rome" both exist. Store timestamps, update in place and let newer facts override older ones.
- **Unsafe memory paths.** A memory tool backed by your file system must reject path traversal such as `../`. Enforce the base directory in your handler, as the docs require.
- **No state on long tasks.** A crash loses hours of work. Save progress files or checkpoints after each meaningful step.

> **Note:** Compaction and clearing are lossy. If a fact matters beyond the next few steps, write it to a notes file or memory store before the context is trimmed, rather than hoping the summary keeps it.

## Revision questions

<details>
<summary>Why is a model "stateless", and how do chat products appear to remember?</summary>

Each API call only sees what you send in that request. Chat products re-send previous turns (and sometimes stored memories) every time, so memory is an application feature, not a model feature.

</details>

<details>
<summary>What is context engineering and how does it differ from prompt engineering?</summary>

Context engineering is choosing everything that goes into the context window at each step: system prompt, tools, retrieved knowledge, history, notes and tool results, and keeping it small and high-signal. Prompt engineering is mainly the wording of the instructions, which is one part of that.

</details>

<details>
<summary>Name four techniques for controlling context length in a long agent run.</summary>

Return small tool outputs, clear old tool results with context editing, compact or summarise older history, and delegate work to subagents with their own contexts. Writing key facts to notes or memory before trimming complements them.

</details>

<details>
<summary>How does the Claude memory tool work, and who stores the data?</summary>

Claude is given a `memory` tool (type `memory_20250818`) with file-style commands (`view`, `create`, `str_replace`, `insert`, `delete`, `rename`) over a `/memories` directory. Your application executes those commands against storage you control and must keep paths inside that directory. Claude only requests the operations.

</details>

<details>
<summary>When would you choose retrieval-based memory over a notes file?</summary>

When the memory is too large to load in full, such as thousands of facts per user. You store embeddings and metadata and retrieve only the top relevant items per turn. For small stores a notes file is simpler and more transparent.

</details>

<details>
<summary>What belongs in agent state, and why persist it outside the process?</summary>

History, the plan, completed steps, tool results and pending approvals. Persisting it (sessions, checkpoints, progress files) lets a run resume after a crash or a human pause without repeating work or losing progress.

</details>

## Related

- [[agents]] for the loop this memory serves
- [[agent-frameworks]] for sessions and checkpointers
- [[subagents]] for offloading context-heavy work
- [[rag]] for the retrieval techniques memory reuses
- [[streaming-and-caching]] for prompt caching and context ordering
- [[agent-safety]] for memory poisoning and data handling
- [[system-prompts]] for what stays fixed in every call
- [[claude-code]] for CLAUDE.md files and automatic compaction in practice
