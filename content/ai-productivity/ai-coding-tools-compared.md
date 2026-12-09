---
title: "AI coding tools compared"
summary: "Every category of AI coding tool (inline completion, IDE chat, agentic IDEs, terminal agents, cloud agents, review bots) with named examples, trade-offs and a comparison table. Product facts are dated December 2026 and change quickly."
parent: null
order: 30
level: intermediate
tags: [ai-coding, tools, productivity, agents]
updated: 2026-12-09
sources:
  - https://docs.claude.com/en/docs/claude-code/overview
  - https://docs.github.com/en/copilot
  - https://developers.openai.com/codex
  - https://cursor.com/docs
  - https://academy.claude.com/courses/claude-code-101
---

## TL;DR

AI coding tools fall into six categories that differ in how much autonomy you hand over: inline completion, IDE chat, agentic IDEs, terminal agents, cloud or background agents, and pull request review bots. Most engineers combine two or three. Pick by task size and verifiability, not by brand. Product names, prices and models change monthly; treat every named fact here as "as of December 2026" and re-check before committing a team.

## Explained simply

### The problem, before any jargon

"Which AI coding tool should I use?" sounds like a question about brands, but the brands keep changing: products are renamed, bought, merged into each other and repriced every few months. If you learn the tools as a list of names, your knowledge is out of date by next quarter.

What does not change is the real choice underneath: **how much of the work you hand over**. Some tools only suggest the next line while you type. Others take a whole task, work on it for an hour in a remote machine and hand back finished code for you to check. The more you hand over, the faster big jobs go, but the more carefully you must describe the job up front and inspect what comes back. Once you see the tools as steps on that ladder, any new product is easy to place.

### The picture to keep in your head

Imagine getting help with a home renovation. Each kind of helper maps onto one category of tool.

- **Inline completion** is a friend who finishes your sentences while you talk. You keep typing code; the tool shows a greyed-out guess of the next line or block (called **ghost text**), and you press Tab to accept it. It must answer in under a second, so it uses small, fast models.
- **IDE chat** is a friend across the table you can ask questions. An **IDE** is your code editor (VS Code, JetBrains). The chat sits in a side panel, sees the file or selection you point at, and answers with code you paste in.
- An **agentic IDE** is a carpenter working in your room while you watch. An **agent** is an AI model running in a loop: it reads files, takes an action, looks at the result and decides the next step until the goal is met. In an agentic IDE it edits many files and shows you each **diff** (the exact lines added and removed) to accept or reject.
- A **terminal agent** is a carpenter you give the keys and a checklist. It runs as a command-line program inside your project folder, edits files, runs commands and tests itself, and works without any particular editor. It can also run unattended in scripts or CI (the automated build and test pipeline).
- A **cloud agent** (or background agent) is a contractor who works offsite. You describe the task; it copies your code into a **sandbox** (an isolated remote machine where it cannot damage anything of yours), works for minutes or hours and returns a **pull request**, a proposed change set for you to review and merge.
- A **review bot** is a building inspector. It reads every pull request and posts comments about likely problems, but it does not build anything.

Where the analogy breaks: a human contractor carries responsibility for their work. An AI tool does not. Whatever it produces, you are the one accountable when it merges.

### Step by step: one task, three helpers

Task from the backlog: "Add pagination to GET /users and update the tests." (Pagination means returning results in pages, for example 20 users at a time using `limit` and `offset` parameters.)

1. **With inline completion only.** You open the route file and start typing `const limit =`. The tool suggests `Number(req.query.limit) || 20`. You accept, keep writing, and accept more suggestions for the offset and the database query. Then you open the test file and do the same. You drove every step; the tool saved keystrokes. You must read every suggestion, because accepting quickly is exactly how small bugs slip in.
2. **With a terminal agent.** In the project folder you start the agent (for example `claude` for Claude Code) and type: "Add limit/offset pagination to GET /users. Update tests. Run them." The agent searches the code, proposes a short plan, edits the route and the tests, runs the test suite, sees one failure, fixes it and shows you the final diff. You review that diff as one unit.
3. **With a cloud agent.** You assign the ticket to the agent from your issue tracker. It sets up the project in a sandbox, makes the change, runs the tests (only if it knows your build and test commands) and opens a pull request. You review it like a stranger's code.

| Helper | Who drives | What you review | Main risk |
| --- | --- | --- | --- |
| Inline completion | You | Each small suggestion | Accepting without reading |
| Terminal agent | Agent, you steer | One diff after tests ran | Broad permissions on your machine |
| Cloud agent | Agent | A finished pull request | Unverified code if tests cannot run |

The task is the same. What changed is how much you specified up front and how you checked the result.

### Matching the task to the helper

A simple rule covers most cases:

- A small edit in one file: inline completion or IDE chat. Anything heavier is slower.
- "Explain this code" or "what does this regex match?": IDE chat.
- A feature touching several files that you want to watch and steer: an agentic IDE or a terminal agent.
- A clear, checkable, repetitive chore (bump a library in 30 repositories, backfill tests): cloud agents, several in parallel.
- A first pass over every pull request: a review bot, always followed by a human reviewer.

If the task is vague, none of the agents help much. Use chat to clarify the task first, then hand it over.

### Why brand names come last

Named products are useful examples, as of December 2026: GitHub Copilot spans completion, chat, agent mode, a cloud coding agent and code review; Cursor is an agentic IDE built on VS Code; Claude Code and OpenAI Codex CLI are terminal agents that also run in the cloud; CodeRabbit and Greptile are review bots. But most tools now offer several categories at once, so features converge. The differences that last are how well the tool understands your whole codebase, what permission and sandbox controls it has, how it bills (a flat price per seat or metered by usage), whether your employer allows it, and how easily you can leave. Writing your project instructions in a shared file such as `AGENTS.md`, which many agents read, keeps you portable.

### How you will use this

- When a new tool appears, place it on the ladder first: does it suggest, chat, edit with approval, run commands, or work offsite?
- Before delegating, ask: is the task well specified, and can its result be checked automatically by tests?
- Give agents the narrowest permissions that work, and run them on a branch or in a sandbox.
- Treat every agent's output and every pull request from a cloud agent as untrusted until reviewed.
- To choose between two tools, run both on the same five real tickets and compare rework, not demos.
- Re-check any product fact or price before committing a team; this field changes monthly.

## Core idea

### The autonomy ladder

The core distinction is **who drives**. At the bottom you drive and the tool suggests; at the top you assign a task and review the result.

```mermaid
flowchart LR
  A["Inline completion<br/>you type, it suggests"] --> B["IDE chat<br/>you ask, you paste"]
  B --> C["Agentic IDE<br/>agent edits files, you approve"]
  C --> D["Terminal agent<br/>agent runs commands and tests"]
  D --> E["Cloud agent<br/>task in, pull request out"]
  E --> F["Review bot<br/>comments on your PR"]
```

Key terms: an **agent** is a model in a loop that can read files, run tools and act on results until a goal is met (builder view: [[ai-engineering/agents]]). A **diff** is the set of line changes. **Sandbox** means an isolated environment where the agent cannot damage your machine. **Agentic** means the tool plans and takes multiple steps, not just one reply. **MCP** (Model Context Protocol) is a standard for plugging tools and data into assistants ([[ai-engineering/mcp]]).

### Category 1: Inline completion

**What it is**: as you type, the tool predicts the next token, line or block (also called **tab completion**, **ghost text**, or "next edit suggestions" when it predicts your next edit location). Latency must be under a second, so it uses small, fast models.

**How it works**: the editor sends the surrounding code (a few hundred lines, open tabs) to a model and shows the suggestion; you press Tab to accept.

**Examples**: GitHub Copilot completions, Cursor Tab, Windsurf Tab or Supercomplete, JetBrains AI and its local completion models, Tabnine, Amazon Q Developer, Gemini Code Assist.

**Use when**: you write code yourself and want boilerplate, test cases and repetitive edits faster. **Risk**: accepting without reading; it is the easiest place for subtle bugs to slip in.

### Category 2: IDE chat

**What it is**: a side panel where you ask questions about the open file or selection, and the assistant answers with code you copy or apply with one click.

**Examples**: Copilot Chat, JetBrains AI Assistant chat, Gemini Code Assist chat, Continue (open-source, bring your own model), Cody-style code-search chat.

**Use when**: explaining unfamiliar code, generating a function, writing a regex, translating between languages. **Limit**: it usually sees only what you point at, so multi-file changes need manual work.

### Category 3: Agentic IDEs

**What it is**: an editor built or extended around an agent that can search the repo, edit many files, run the terminal and iterate on errors, showing you diffs to accept or reject.

**Examples**: Cursor (a VS Code fork, with agent mode, parallel agents and background agents), Windsurf (Cascade agent; owned by Cognition as reported in 2025), VS Code with Copilot agent mode, Zed agent panel, Google Antigravity (agent-first IDE announced for Gemini models), Kiro (spec-driven IDE from AWS), JetBrains Junie.

**Use when**: multi-file features where you want to watch and steer visually. **Trade-off**: you are tied to an editor, and some are forks that lag behind upstream VS Code extensions.

### Category 4: Terminal agents

**What it is**: a command-line program that runs in your repo directory. It reads and edits files, runs shell commands, tests and git, and works in a **loop**: explore, plan, change, verify. No editor lock-in; it also runs headless in CI or scripts.

**Examples**:

- **Claude Code** (Anthropic): terminal, IDE extensions, desktop and web. Features include `CLAUDE.md` memory, skills, subagents, hooks, MCP, slash commands and permission modes. Course: [Claude Code 101](https://academy.claude.com/courses/claude-code-101).
- **OpenAI Codex CLI**: open-source CLI that also pairs with Codex cloud tasks and IDE extensions, included with paid ChatGPT plans as of late 2026.
- **Gemini CLI** (Google): open-source terminal agent. Reports in 2026 say Google is steering users toward the Antigravity CLI; check Google's current status before standardising on it.
- **Aider**, **OpenCode**, **Cline** (VS Code extension but agent-style), **Goose**: open-source, bring your own model or API key.
- **Amazon Q Developer CLI / Kiro CLI**, **Qwen Code**, **Crush**: vendor or community CLIs.

**Use when**: bigger tasks, scripts, CI automation, remote servers, or any workflow where you want the agent to run tests itself. **Trade-off**: a learning curve and a permission model you must understand ([[ai-safety-privacy-users]]).

### Category 5: Cloud and background agents

**What it is**: you describe a task (often from a ticket, chat or issue), the agent runs in a remote sandbox that clones your repo, works for minutes to hours and returns a branch or **pull request (PR)**. You can run many in parallel.

**Examples**: Codex cloud, Claude Code on the web and background sessions, GitHub Copilot coding agent (assign an issue to Copilot), Cursor background agents, Devin (Cognition), Google Jules, Factory droids, Sourcegraph Amp-style hosted agents.

**Use when**: well-specified, verifiable chores: dependency bumps, small bug fixes, test backfill, migrations across many files, documentation. **Trade-off**: harder to steer midway, environment setup must be right (it needs your build and test commands), and you must review every PR as untrusted. See [[reviewing-ai-code]].

### Category 6: Pull request review bots

**What it is**: a bot that reads each PR and posts comments, summaries and sometimes suggested fixes. Often runs on every push.

**Examples**: GitHub Copilot code review, CodeRabbit, Greptile, Qodo (formerly CodiumAI) PR-Agent, Graphite Diamond or Agent, Claude Code GitHub Action and `/review`-style commands, Sourcery, SonarQube AI features.

**Use when**: you want a first-pass reviewer for typos, null checks, missing tests and obvious security smells. **Trade-off**: noise (false positives) and a false sense of safety; it does not replace human review ([[software-engineering/code-review-collaboration]]).

### Other tool types worth knowing

- **App builders** ("vibe coding" tools: Lovable, Bolt, v0, Replit Agent): describe an app, get a running prototype. Great for demos; production readiness needs your engineering.
- **Code search and context tools**: Sourcegraph, Context7 and documentation MCP servers that fetch current library docs to fight outdated API suggestions.
- **Test and security assistants**: Snyk and Semgrep AI features, Diffblue-style test generators.

### Comparison of the main named tools (as of December 2026)

Facts from vendor docs and 2026 comparison articles; prices omitted on purpose because plans and usage-based billing change often. Verify on each vendor's pricing page.

| Tool | Category | Surface | Models | Notable strengths | Notes |
| --- | --- | --- | --- | --- | --- |
| Claude Code | Terminal agent (also IDE, web) | CLI, VS Code and JetBrains, desktop, web, GitHub Action | Claude models | Hooks, skills, subagents, MCP, strong headless use | Tied to Anthropic models; plans or API billing |
| Cursor | Agentic IDE | VS Code fork, plus CLI and web agents | Many vendors, with Auto routing | Fast Tab completion, parallel and background agents | Editor switch required |
| GitHub Copilot | Completion, chat, agent, cloud agent, review | VS Code, JetBrains, Visual Studio, GitHub.com | Multiple vendors | Deepest GitHub integration (issues, PRs) | Org controls and billing via GitHub |
| OpenAI Codex | Terminal and cloud agent | CLI, IDE extension, cloud, ChatGPT | OpenAI models | Parallel cloud tasks returning PRs | Bundled with ChatGPT plans |
| Gemini CLI / Antigravity | Terminal agent / agentic IDE | CLI, IDE | Gemini models | Very long context, Google ecosystem | Gemini CLI reported being superseded; confirm |
| Windsurf | Agentic IDE | Own IDE and plugins | Own and third-party | Cascade agent flow, codebase mapping | Owned by Cognition |
| Aider / OpenCode / Cline | Terminal or extension | CLI or VS Code | Any API or local model | Open source, model choice, local models | You manage keys and cost |
| CodeRabbit / Greptile | PR review bot | GitHub, GitLab apps | Vendor-managed | Automatic PR comments | Tune to reduce noise |

### How to choose

```mermaid
flowchart TD
  A["What is the task?"] --> B{"Small edit in one file?"}
  B -->|"Yes"| C["Inline completion or IDE chat"]
  B -->|"No"| D{"Need to watch and steer visually?"}
  D -->|"Yes"| E["Agentic IDE"]
  D -->|"No"| F{"Well specified and testable?"}
  F -->|"Yes, and long"| G["Cloud or background agent"]
  F -->|"Yes, interactive"| H["Terminal agent"]
  F -->|"No"| I["Chat to clarify first"]
```

Selection criteria that outlast brands: model quality on your languages, how well it sees your repo, permission and sandbox controls, cost shape (flat seat versus metered tokens), team admin and audit features, whether your employer has approved it, and portability (avoid locking prompts and rules into one vendor; `AGENTS.md` is read by many agents).

## Example

### Example 1: same task, three tools

Task: "Add pagination to GET /users and update tests."

```bash
# Terminal agent (Claude Code): interactive, runs tests itself
cd my-api
claude
# > Add limit/offset pagination to GET /users. Update tests. Run them.
# Expected: the agent proposes a plan, edits routes and tests, runs the test suite,
# and shows a diff for you to review.

# Headless (non-interactive) use in a script or CI
claude -p "List functions in src/ with no test coverage" --output-format json
```

In an agentic IDE you would type the same request into the agent panel and accept per-file diffs. With a cloud agent you would assign the issue and later review the PR it opens.

### Example 2: choosing by task (worked decision)

| Task | Tool category | Why |
| --- | --- | --- |
| Rename a variable across 3 lines | Inline completion | Faster than any chat |
| "What does this regex match?" | IDE chat | Explanation only |
| New feature touching 8 files | Terminal agent or agentic IDE | Needs repo search and test runs |
| Bump a library in 30 repos | Cloud agents | Parallel, mechanical, verifiable |
| Catch missing null checks before merge | Review bot plus human | Cheap first pass |

### Example 3: a trial protocol for a team

```text
1. Pick 5 real tickets of varying size from your backlog.
2. Run each with tool A and tool B, same prompt, same repo state.
3. Record: time to first working diff, number of review fixes needed,
   tests passing on first run (y/n), tokens or credits used.
4. Review blind: have a teammate grade the diffs without knowing which tool.
5. Decide on measured rework, not demos.
```

## Pitfalls

- **Choosing by a leaderboard**: benchmark scores do not reflect your repo, language or conventions. Run your own trial.
- **Stale facts**: this field changes monthly (renames, acquisitions, discontinued CLIs, pricing moving from seats to usage). Re-check before buying.
- **Vendor lock-in**: rules, prompts and workflows stored in one tool's private format are costly to move. Prefer `AGENTS.md`, plain scripts and MCP.
- **Running agents with broad permissions**: auto-approve modes can delete files or push code. Use sandboxes, branches and allow-lists.
- **Accepting completions unread**: the speed is the danger. Read what you Tab through.
- **Cloud agents without a runnable environment**: if the agent cannot run your tests, it ships unverified code.
- **Cost surprises**: agentic loops consume many tokens. Set budgets and monitor usage ([[ai-engineering/llm-observability-cost]]).
- **Ignoring company policy**: sending code to a third-party tool may be prohibited.

> **Note:** Capabilities converge: most tools now offer chat, agent mode and background tasks. The differentiators that last are context handling, permission controls, integrations and how well the tool fits your workflow, not the logo.

## Revision questions

<details>
<summary>What are the main categories of AI coding tools and how do they differ in autonomy?</summary>

Inline completion (you drive, it suggests), IDE chat (you ask, you apply), agentic IDEs (agent edits, you approve diffs), terminal agents (agent runs commands and tests), cloud or background agents (task in, PR out) and PR review bots (comment on your changes). Autonomy and the need for upfront specification rise down that list.

</details>

<details>
<summary>When would you choose a cloud agent over a terminal agent?</summary>

For well-specified, verifiable, parallelisable tasks (dependency upgrades, test backfill, mechanical migrations) where you do not need to watch. Terminal agents suit interactive work where you steer and need local tools, secrets or hardware.

</details>

<details>
<summary>How would you evaluate two coding tools for your team?</summary>

Run both on the same real tickets and measure time to first working diff, review rework, test pass rate, cost, and have a teammate grade diffs blind. Also compare security controls, admin features and policy fit.

</details>

<details>
<summary>What is the main risk of inline completion compared with an agent?</summary>

Volume of unreviewed small changes: each suggestion is easy to accept without reading, so subtle bugs and outdated API usage enter the code. Agents produce larger diffs, which are riskier in size but easier to review as a unit.

</details>

<details>
<summary>Why prefer an AGENTS.md or plain scripts over tool-specific configuration?</summary>

Portability. Many agents read `AGENTS.md`, and plain scripts and MCP servers work across tools, so you can switch vendors without rewriting your workflow knowledge.

</details>

<details>
<summary>Do review bots remove the need for human code review?</summary>

No. They catch mechanical issues and add a cheap first pass, but they miss design, domain and intent problems and can generate noise. Humans stay accountable for what merges.

</details>

## Related

- [[agentic-coding-workflow]] for how to run an agent well
- [[reviewing-ai-code]] for verifying what agents produce
- [[ai-tools-landscape]] for the wider tool map beyond code
- [[choosing-models]] for model tiers and modes
- [[ai-safety-privacy-users]] for permissions and data rules
- [[ai-engineering/claude-code]] for Claude Code specifics
- [[ai-engineering/agents]] for how agents work underneath
- [[software-engineering/code-review-collaboration]] for human review practice
