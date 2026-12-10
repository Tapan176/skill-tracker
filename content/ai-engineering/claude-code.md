---
title: "Claude Code"
summary: "Anthropic's agentic coding tool for the terminal, IDEs, desktop and web: how it works (the agentic loop and tools), installing it, giving it project context with CLAUDE.md, permission modes, sessions, commands and the main ways to extend it."
parent: null
order: 90
level: beginner
tags: [coding-agents]
updated: 2026-12-09
sources:
  - https://code.claude.com/docs/en/overview
  - https://code.claude.com/docs/en/quickstart
  - https://code.claude.com/docs/en/how-claude-code-works
  - https://code.claude.com/docs/en/memory
  - https://code.claude.com/docs/en/permission-modes
  - https://code.claude.com/docs/en/commands
  - https://code.claude.com/docs/en/headless
  - https://code.claude.com/docs/en/best-practices
  - https://academy.claude.com/courses/claude-code-101
  - https://academy.claude.com/courses/claude-code-in-action
---

## TL;DR

Claude Code is an AI coding **agent**: you describe a task in plain language and it reads your code, edits files, runs commands and tests, and repeats until the job is done, asking permission for risky steps. It runs in your terminal (`claude`), in VS Code and JetBrains, in a desktop app, on the web and in CI. You steer it with a project `CLAUDE.md` file (standing instructions), permission modes and rules (what it may do without asking), and extensions such as skills, MCP servers, hooks and subagents.

## Explained simply

### The problem, before any jargon

A chat assistant can explain code and write snippets, but you still do the work around it: copy code out of the chat, paste it into the right file, run the tests, copy the error back in, and repeat. You become the hands of the model, and most of your time goes into shuttling text back and forth. The model also never sees your actual project, only the pieces you chose to paste.

Claude Code removes that shuttling. It is a program that runs next to your code (in your terminal, editor, desktop app, browser or CI) and lets the model look at files, change them and run commands itself, asking you before risky steps. You describe the goal ("make the failing test pass") and it does the legwork, then shows you the result.

### The picture to keep in your head

Picture hiring a skilled contractor to renovate a room in your house.

- You do not hand them each tool and say "now turn this screw". You give a goal: "turn this into a home office, keep the bookshelf". Software that works towards a goal by choosing its own steps is an **agent**. A tool that only suggests the next lines while you type is an **assistant**.
- The contractor works in rounds: look around, do some work, check it, and look again if something is off. That repeating cycle is the **agentic loop**: **gather context** (search and read files), **take action** (edit files, run commands), **verify** (run tests, read the output). It repeats until the task is done.
- The contractor's toolbox (tape measure, drill, saw) is the set of **tools**: reading and editing files, searching, running shell commands, fetching web pages, asking you questions.
- The contractor can only keep so much in their head at once: what you said, what they saw in each room, what each test told them. That working memory is the **context window**. When it gets full, Claude Code **compacts** it, meaning it replaces the long conversation with a summary. A new session starts with an empty head.
- The note you tape to the front door ("the fuse box is in the basement, never paint the oak floor") is **`CLAUDE.md`**: a file in your project that is loaded at the start of every session with standing instructions such as how to run tests.
- How much you trust the contractor to act without phoning you is the **permission mode**. In **Manual** mode they ask before each edit. In **Accept edits** they edit files and run basic file commands freely, but still ask before other commands. In **Plan** mode they may look around and propose a plan, but not touch anything yet.
- Photos taken before every change, so you can put things back, are **checkpoints**. `Esc` twice or `/rewind` restores your files.
- When the job needs a specialist, the contractor calls one in: an **MCP server** connects Claude to an outside system (an issue tracker, a database), and a **subagent** is a helper with its own separate context.

Where the analogy breaks: the contractor forgets everything between visits unless it is written down (in `CLAUDE.md` or memory files), and the "photos" only cover files on your machine. A deploy, a pushed commit or a database change is not undone by a rewind.

### Step by step: adding validation to an API endpoint

You are in a Node.js project with Jest tests and a `CLAUDE.md` that lists the command `npx jest path/to/file.test.ts`. You type: "add input validation to POST /orders: quantity must be a positive integer. write a test first, then make it pass."

1. **Gather context.** Claude reads `CLAUDE.md` (already loaded), searches for "orders", and reads `src/handlers/orders.ts` and its test file. Nothing has changed yet.
2. **Take action: the test.** It proposes a new test that sends `quantity: 0` and expects a 400 error. In Manual mode you see the edit and approve it.
3. **Verify.** It runs `npx jest src/handlers/orders.test.ts`. The new test fails, which is the expected result: the code has no validation yet.
4. **Take action: the fix.** It edits the handler to reject anything that is not a positive integer, using the project's `AppError` class because `CLAUDE.md` said so.
5. **Verify again.** It reruns the same command. All tests pass. It shows you the output.
6. **Report.** It summarises what it changed. If you dislike the approach, `Esc` `Esc` rewinds both files to before step 2.

| Round | Phase | What Claude did | Test status |
| --- | --- | --- | --- |
| 1 | Gather | Read handler and tests | not run |
| 2 | Act | Wrote failing test | not run |
| 3 | Verify | Ran Jest | 1 failing |
| 4 | Act | Edited handler | not run |
| 5 | Verify | Ran Jest | all passing |

Notice that step 3 and step 5 only work because Claude had a way to check itself. Without the test command it would stop when the code merely *looks* right.

### Why CLAUDE.md matters so much

Every session starts fresh, so anything Claude must know every time goes in `CLAUDE.md`: build and test commands, conventions, and traps it cannot guess from the code. Running `/init` writes a starter version by reading the repo. Keep it short (under about 200 lines) and concrete. A file is only guidance, though: "never read .env" in `CLAUDE.md` can be ignored. Things that must never happen belong in **permission rules** (allow or deny lists in `.claude/settings.json`) or **hooks** (scripts that run automatically on events).

### Keeping a session healthy

- `/context` shows what is filling the context window. `/compact` summarises on demand. `/clear` starts over, which is a good habit between unrelated tasks.
- Sessions are saved, so `claude -c` continues the latest one and `claude -r` picks an older one.
- `claude -p "..."` (print mode) runs one task with no conversation, which is how you use it from scripts and CI.

### How you will use this

- Start in a project with `claude`, ask "what does this project do and how do I run its tests?" before asking for changes.
- Write the test or build command into `CLAUDE.md` early; it is the single most useful line.
- Use Plan mode to explore unfamiliar code, Manual for sensitive code, Accept edits once you trust the direction (`Shift+Tab` cycles modes).
- Give specific prompts: which bug, where you saw it, how to know it is fixed.
- Treat rewinds as local only, and keep `bypassPermissions` for disposable containers.

## Core idea

### Assistant vs agent

An inline code **assistant** suggests the next lines in the file you are editing. An **agent** works on a goal: it decides which files to read, which commands to run and what to change, then checks its own work. Claude Code is the second kind. Anthropic calls the software around the model the **agentic harness**: it gives the model tools, manages what the model sees, and enforces permissions.

### The agentic loop

Every task cycles through three phases that blend together:

```mermaid
flowchart LR
  P["Your prompt"] --> G["Gather context: search and read files"]
  G --> A["Take action: edit files, run commands"]
  A --> V["Verify: run tests, read output"]
  V -->|not done| G
  V -->|done| R["Report back"]
  Y["You: interrupt or steer anytime"] -.-> G
```

Ask "fix the failing tests" and it might run the test suite, read the error, search for the relevant source, edit it, and rerun the tests, chaining dozens of tool calls. You can press `Esc` to stop it, or type a correction while it works and it picks it up after the current step.

### Tools

| Category | What Claude can do |
| --- | --- |
| File operations | Read, edit, create, rename files |
| Search | Find files by pattern, search contents with regex |
| Execution | Run shell commands: builds, tests, git, package managers |
| Web | Search the web, fetch docs |
| Orchestration | Ask you questions, start subagents, track tasks |

Anything you could do from the command line, it can do too, subject to permissions.

### Context: what Claude knows

The **context window** is everything the model can see right now: your conversation, file contents it read, command output, plus instructions loaded at startup. Each new session starts fresh. Knowledge carries over through:

| Mechanism | Who writes it | Loaded | Use for |
| --- | --- | --- | --- |
| `CLAUDE.md` (project: `./CLAUDE.md`; personal: `~/.claude/CLAUDE.md`; private per-project: `CLAUDE.local.md`) | You | Every session | Build and test commands, conventions, gotchas |
| `.claude/rules/*.md` | You | Every session, or only for matching paths | Topic- or folder-specific rules |
| Auto memory (`MEMORY.md`) | Claude | Start of session (first 200 lines or 25 KB) | Preferences and corrections Claude learned |
| Skills | You or your team | Only when relevant | Multi-step procedures (see [[agent-skills]]) |

If a repo already has an `AGENTS.md` (the file other coding agents read), Claude Code can use it. `/init` generates a starter `CLAUDE.md` by analysing the codebase. Keep it short (under about 200 lines) and concrete: "Run `pnpm test` before committing" beats "test your changes". `CLAUDE.md` is guidance, not enforcement; hard rules belong in permissions or hooks.

When context fills up, Claude Code **compacts** the conversation into a summary automatically. `/context` shows what is using space, `/compact` summarises on demand, and `/clear` starts a fresh conversation (a good habit between unrelated tasks).

### Permission modes

A **permission mode** sets what Claude may do without asking. Press `Shift+Tab` to cycle in the terminal.

| Mode (config value) | Runs without asking | Good for |
| --- | --- | --- |
| Manual (`default`) | Reads in your project | Unfamiliar or sensitive code |
| Accept edits (`acceptEdits`) | Reads, file edits, basic file commands | Iterating on code you are reviewing |
| Plan (`plan`) | Reads; proposes a plan, no source edits | Exploring before changing anything |
| Auto (`auto`) | Most actions, with a background classifier blocking risky ones | Long tasks with fewer prompts |
| `dontAsk` | Only pre-approved tools; everything else denied | CI and scripts |
| `bypassPermissions` | Everything | Isolated containers or VMs only |

With Claude Code v2.1.283 or later, interactive terminal and VS Code sessions start in auto mode by default (if your account and model support it); `claude -p` scripts start in Manual. You can add **permission rules** in `.claude/settings.json` (for example allow `Bash(npm test *)`, deny `Read(./.env)`), and approvals you give with "don't ask again" are saved to `.claude/settings.local.json`.

### Safety nets

- **Checkpoints**: Claude Code snapshots files it edits. Press `Esc` twice or run `/rewind` to go back. Checkpoints do not undo remote effects (deploys, database writes, pushed commits).
- **Sessions** are saved locally, so `claude -c` continues the latest one and `claude -r` (or `/resume`) picks an older one.

### Where it runs

Terminal CLI, VS Code and JetBrains extensions, the Claude desktop app, claude.ai/code in the browser (cloud sessions), Remote Control (drive a local session from a browser or phone), and CI via GitHub Actions or GitLab. The loop, tools and configuration are the same everywhere.

### Extending it

| Extension | What it adds | Covered in |
| --- | --- | --- |
| Skills (`.claude/skills/`) | Reusable procedures and slash commands | [[agent-skills]] |
| MCP servers | Access to external systems (issue trackers, databases, browsers) | [[mcp]] |
| Hooks | Scripts that run on events, for rules that must always apply | [[claude-code-workflows]] |
| Subagents (`.claude/agents/`) | Specialised helpers with their own context and tools | [[subagents]] |
| Plugins | Bundles of the above you can install and share | [[claude-code-workflows]] |

## Example

### 1. Install, start, and ask about a project

```bash
# macOS, Linux, WSL (native installer, auto-updates)
curl -fsSL https://claude.ai/install.sh | bash
# Windows PowerShell:  irm https://claude.ai/install.ps1 | iex
# Homebrew alternative: brew install --cask claude-code

claude --version
```

Expected output (your version will differ):

```text
2.1.330 (Claude Code)
```

```bash
cd ~/code/my-api
claude                     # first run opens a browser to sign in
```

```text
> what does this project do, and how do I run its tests?
```

Expected result: Claude lists and reads files such as `README.md`, `package.json` and the `src/` tree, then answers with a short overview and the test command it found, for example "This is an Express REST API for orders... run tests with `npm test` (Jest)". No files are changed.

### 2. Give it project memory with /init and CLAUDE.md

```text
> /init
```

Claude analyses the repo and writes a starter `CLAUDE.md`. Trim it to what Claude cannot infer by itself:

```markdown
# Commands
- Install: `npm ci`
- Test one file: `npx jest path/to/file.test.ts`
- Lint and typecheck: `npm run lint && npx tsc --noEmit`

# Conventions
- API handlers live in `src/handlers/`, one file per resource.
- Use the `AppError` class from `src/errors.ts`; never throw raw strings.

# Gotchas
- Integration tests need `docker compose up db` first.
- Never edit files in `src/generated/`; run `npm run codegen` instead.
```

```text
> /context all
```

Expected result: the context view lists `CLAUDE.md` under memory files, confirming it loaded. In later sessions Claude runs `npx jest` on single files and avoids `src/generated/` without being told again.

### 3. Make a change, review it, and script a one-off task

```text
> add input validation to POST /orders: quantity must be a positive integer.
  write a test first, then make it pass. show me the test output.
```

Expected flow: Claude reads `src/handlers/orders.ts`, writes a failing test, edits the handler, runs `npx jest src/handlers/orders.test.ts`, and shows the passing output. In Manual mode you approve each edit; press `Shift+Tab` to switch to Accept edits if you trust the direction. If you dislike the result, `Esc` `Esc` rewinds the files.

Run the same agent non-interactively from a script or CI with `-p` (print mode):

```bash
claude -p "List every exported function in src/handlers as JSON" \
  --output-format json \
  --json-schema '{"type":"object","properties":{"functions":{"type":"array","items":{"type":"string"}}},"required":["functions"]}' \
  | jq '.structured_output'
```

Expected output (names depend on your code):

```text
{
  "functions": ["createOrder", "getOrder", "listOrders"]
}
```

`--json-schema` makes the answer machine-readable; the JSON envelope also includes the session ID, usage and an estimated `total_cost_usd`.

## Pitfalls

- **Vague prompts.** "Fix the bug" makes Claude guess. Say which bug, where you saw it, and how to know it is fixed.
- **No way to verify.** Without a test, build or lint command, Claude stops when the work *looks* done. Put the check command in `CLAUDE.md` and ask for evidence.
- **Bloated CLAUDE.md.** Long files get followed less reliably and cost context every session. Keep facts Claude cannot infer; move procedures to skills and folder-specific rules to `.claude/rules/`.
- **Treating CLAUDE.md as a security control.** "Never read .env" is guidance. Use deny rules or hooks for things that must never happen.
- **One endless session.** Mixing unrelated tasks fills context with noise. Use `/clear` between tasks and `claude -c` or `/resume` to come back.
- **Trusting checkpoints for remote actions.** Rewind restores local files only. Pushes, deploys and database changes need permission rules and human approval.
- **Running bypassPermissions on your laptop.** It removes almost every safety prompt. Keep it for disposable containers or VMs.
- **Copying old tutorials.** Custom commands in `.claude/commands/` still work but are now part of skills; the npm install method and some flags have changed. Check the current docs and `claude --help`.

> **Note:** Claude Code works best when it can check its own work. A single line in `CLAUDE.md` with your test command often matters more than any prompt wording.

## Revision questions

<details>
<summary>What are the three phases of Claude Code's agentic loop?</summary>

Gather context (search and read), take action (edit files, run commands) and verify results (run tests, read output). It repeats them until the task is complete, and you can interrupt at any time.

</details>

<details>
<summary>What belongs in CLAUDE.md, and what does not?</summary>

Short, concrete facts needed in every session: build and test commands, conventions, gotchas Claude could not infer from the code. Multi-step procedures belong in skills, folder-specific rules in `.claude/rules/`, and rules that must never be broken in permissions or hooks.

</details>

<details>
<summary>How do Manual, Accept edits and Plan mode differ?</summary>

Manual asks before edits and most commands. Accept edits lets Claude edit files and run basic file commands without asking. Plan lets it read and propose a plan but not edit source files until you approve.

</details>

<details>
<summary>What would happen if you relied on /rewind after Claude ran a database migration on staging?</summary>

The local files would be restored, but the migration already ran on the staging database and would not be undone. Remote side effects need to be gated before they happen.

</details>

<details>
<summary>When would you use `claude -p` instead of an interactive session?</summary>

For scripts, CI jobs and one-off automated tasks where nobody is watching, often with `--output-format json` and an explicit `--allowedTools` list.

</details>

<details>
<summary>Practical: write a CLAUDE.md "Commands" section for a Python project that uses uv, pytest and ruff.</summary>

```markdown
# Commands
- Install deps: `uv sync`
- Run all tests: `uv run pytest -q`
- Run one test: `uv run pytest tests/test_api.py::test_create -q`
- Lint and format: `uv run ruff check . && uv run ruff format .`
```

</details>

## Related

- [[claude-code-workflows]]
- [[ai-native-sdlc]]
- [[agent-skills]]
- [[mcp]]
- [[subagents]]
- [[agent-safety]]
