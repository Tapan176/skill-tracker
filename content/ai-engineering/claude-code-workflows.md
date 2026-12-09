---
title: "Claude Code workflows"
summary: "Practical Claude Code workflows: explore-plan-implement with plan mode, team skills and slash commands, hooks for rules that must always run, MCP servers, subagents and worktrees for parallel work, and GitHub Actions for @claude and automated reviews."
parent: claude-code
order: 10
level: intermediate
tags: [coding-agents]
updated: 2026-12-09
sources:
  - https://code.claude.com/docs/en/best-practices
  - https://code.claude.com/docs/en/common-workflows
  - https://code.claude.com/docs/en/permission-modes
  - https://code.claude.com/docs/en/skills
  - https://code.claude.com/docs/en/hooks-guide
  - https://code.claude.com/docs/en/mcp
  - https://code.claude.com/docs/en/sub-agents
  - https://code.claude.com/docs/en/worktrees
  - https://code.claude.com/docs/en/github-actions
  - https://academy.claude.com/courses/claude-code-in-action
---

## TL;DR

Good Claude Code work follows a loop: **explore and plan** before editing (plan mode), **implement against a check** (tests, build, lint), then **review and ship**. You make that loop repeatable with files committed to the repo: `CLAUDE.md` for facts, **skills** for procedures and slash commands, **hooks** for rules that must always run, `.mcp.json` for shared tool access, and `.claude/agents/` for specialised subagents. Worktrees let several sessions run in parallel, and the GitHub Action brings the same agent into issues and pull requests.

## Explained simply

### The problem, before any jargon

Claude Code is an AI coding agent that runs in your terminal: you describe a change, and it reads files, edits them and runs commands. Used casually ("add rate limiting"), it often works, but three things go wrong again and again. It starts editing before it understands how the code is organised, so it builds the right thing in the wrong place. It stops when the work *looks* finished, not when it *is* finished, because nothing told it how to check. And every teammate prompts it differently, so the same task gets done five different ways, and rules like "always format the code" are followed only when someone remembers to ask.

A **workflow** here means two things: a loop you follow for each task (understand, plan, build, check) and a handful of files committed to the repository that make the agent behave the same way for everyone, every time.

### The picture to keep in your head

Think of Claude Code as a skilled cook joining a professional kitchen.

- Before service, the head chef reads the orders and plans the courses before anyone lights a burner. That is **plan mode**: a setting in which Claude reads files and proposes a plan but cannot edit your source code. You toggle it with `Shift+Tab`.
- On the wall is a short sheet of house facts every cook must know ("we use Redis for caching; tests run with `npm test`"). That is **`CLAUDE.md`**, a file in the repo root that is loaded into every session.
- A recipe binder sits on the shelf and is opened only for the dish being cooked. Each recipe is a **skill**: a file at `.claude/skills/<name>/SKILL.md` describing a procedure. A skill also gives you a **slash command**: `fix-issue` becomes `/fix-issue`.
- Some rules do not depend on anyone's memory: the fire alarm is wired in, and every plate passes under the heat lamp. Those are **hooks**: commands Claude Code itself runs at fixed moments, such as right after a file is edited or when Claude tries to finish. A hook can block an action.
- Suppliers deliver through a standard back door. That is **MCP** (Model Context Protocol), the standard way to connect Claude to outside systems such as an issue tracker or a docs wiki. Shared connections are listed in `.mcp.json`.
- A sous-chef takes a side job in another corner so the main counter stays clear. That is a **subagent**: a separate Claude instance with its own memory of the conversation (its own **context window**), its own instructions and a limited set of tools. It does the job and hands back only a summary.
- Two cooks work at separate stations so they never bump elbows. That is a **git worktree**: a second checkout of the repo on its own branch, so two sessions can edit in parallel without collisions.
- The restaurant also takes orders from a ticket printer, not just the counter. That is the **GitHub Action**: Claude Code running in GitHub when someone writes `@claude` in an issue or pull request.

### Step by step: adding rate limiting to an API

The task: limit every `/api` route to 100 requests per minute per API key, and reply with status 429 and a `Retry-After` header when the limit is exceeded.

1. **Start in plan mode.** Run `claude --permission-mode plan` and describe the task, asking Claude to look at how middleware is wired today and to say which tests it will add.
2. **Claude explores.** It reads `src/app.ts`, the middleware folder and the existing tests. No file changes, because plan mode forbids them.
3. **Claude proposes a plan.** For example: (1) add `src/middleware/rateLimit.ts` using the existing Redis client, (2) register it before the router, (3) add tests for the limit, the 429 status and the header, (4) document the limit in the README.
4. **You correct the plan.** You press `Ctrl+G` to edit it in your editor and add "use an in-memory store in tests". Catching this now costs one line; catching it after implementation costs a rewrite.
5. **You approve.** Claude switches to an editing mode and writes the middleware and tests.
6. **Claude runs the check.** The tests report three passes: 100 requests allowed, request 101 gets 429, `Retry-After` is set. If one had failed, Claude would fix and rerun, because you gave it something concrete to check against.
7. **Review with fresh eyes.** `/code-review` checks the diff in a fresh subagent that never saw Claude's reasoning, so it is not biased by it.
8. **Commit and open a pull request.**

The key move is step 6. A test, a build, a linter or a screenshot turns "looks done" into "is done".

### Making checks impossible to skip

You can ask for the check in your prompt ("keep going until the auth tests pass"), but the model might still forget. Stricter options:

- `/goal` sets a goal that a separate model checks after each turn.
- A `Stop` hook runs when Claude tries to finish. If it runs `npx tsc --noEmit` and exits with code 2 while type errors remain, the errors are sent back to Claude and it has to keep working. Exit code 0 means "no objection".
- A `PostToolUse` hook that runs Prettier after every `Edit` or `Write` means every edited file is formatted, whether or not anyone asked.

The rule of thumb: put facts in `CLAUDE.md`, procedures in skills, and anything that must happen every single time in a hook.

### Working in parallel

A subagent is good for a side investigation or a noisy job (searching a large codebase, reviewing a diff) because the mess stays in its context and you get a short report. A security-reviewer subagent defined in `.claude/agents/security-reviewer.md` can be given read and search tools but not `Edit` or `Write`, so it can look but never change code. Subagents cost extra tokens, so use them for a reason, not by reflex.

For two genuinely separate tasks, start a second session with `claude --worktree feature-auth`. It gets its own checkout on its own branch under `.claude/worktrees/`.

### How you will use this

- A change touching several files or code you do not know: start in plan mode and edit the plan before approving.
- Any task: tell Claude which command proves it is finished.
- A rule the team keeps forgetting: turn it into a hook in `.claude/settings.json`.
- A procedure you repeat (fix an issue, cut a release): write a skill and call it as a slash command.
- A tool your team shares (tracker, wiki): add it once with `claude mcp add --scope project`, which writes `.mcp.json`.
- Reviews and issue triage in GitHub: run `/install-github-app` once, then mention `@claude` in a comment.
- Commit all of it, so every teammate and every CI run gets the same agent behaviour; keep personal tweaks in `CLAUDE.local.md` and `.claude/settings.local.json`.

## Core idea

### The core loop: explore, plan, implement, verify

```mermaid
flowchart LR
  E["Explore: read code in plan mode"] --> P["Plan: Claude proposes, you edit the plan"]
  P --> I["Implement: edits plus tests"]
  I --> V{"Check passes?"}
  V -->|No| I
  V -->|Yes| R["Review: fresh reviewer or /code-review"]
  R --> S["Commit and open PR"]
```

**Plan mode** is a permission mode in which Claude reads files and proposes a plan but does not edit your source. Enter it with `Shift+Tab`, by prefixing a prompt with `/plan`, or with `claude --permission-mode plan`. When the plan appears you can approve it (Claude switches to an editing mode and starts work), keep refining it, or press `Ctrl+G` to edit the plan in your text editor. Plan first when the change touches several files, when you do not know the code well, or when getting the approach wrong is expensive. For a one-line fix, skip it.

**Give Claude a check to run.** Claude stops when the work looks done; a test, build exit code, linter or screenshot lets it know whether it *is* done. You can enforce this with increasing strictness:

| Strictness | How |
| --- | --- |
| Ask in the prompt | "run the auth tests and keep going until they pass" |
| Set a goal | `/goal all tests in tests/auth pass and lint is clean` (a separate model checks after each turn) |
| Enforce with a hook | A `Stop` hook that exits 2 while `tsc` fails sends Claude back to work |
| Independent review | `/code-review` reviews the diff in a fresh subagent that never saw your reasoning |

### Where team workflow lives

```mermaid
flowchart TD
  R["repo root"] --> C["CLAUDE.md: facts for every session"]
  R --> M[".mcp.json: shared MCP servers"]
  R --> D[".claude/"]
  D --> S["settings.json: permissions, hooks"]
  D --> K["skills/name/SKILL.md: procedures, slash commands"]
  D --> A["agents/name.md: subagents"]
  D --> RU["rules/*.md: path-scoped rules"]
  D --> H["hooks/*.sh: hook scripts"]
```

Everything here can be committed, so every teammate (and every CI run) gets the same agent behaviour. Personal overrides go in `CLAUDE.local.md`, `.claude/settings.local.json` and `~/.claude/`.

### Choosing the right mechanism

| You want | Use | Why |
| --- | --- | --- |
| Claude to know a fact every session | `CLAUDE.md` | Always loaded, cheap if short |
| A repeatable procedure or `/command` | Skill | Loads on demand; can take `$ARGUMENTS`, run scripts |
| Something to happen *every* time (format, block, notify) | Hook | Deterministic; does not depend on the model remembering |
| Access to an outside system | MCP server | Standard tool interface; OAuth for remote servers |
| A focused helper with its own context and limited tools | Subagent | Keeps noisy work out of your main context; independent view |
| Several tasks at once | Worktrees or cloud sessions | Separate checkouts, no edit collisions |

Custom slash commands are now skills: a file at `.claude/skills/fix-issue/SKILL.md` gives you `/fix-issue`. Old `.claude/commands/*.md` files still work.

### Hooks in one paragraph

A **hook** is a command Claude Code runs at a lifecycle event. The important events are `PreToolUse` (before a tool runs, can block it), `PostToolUse` (after it succeeds, for example to format a file), `Stop` (when Claude tries to finish), `SessionStart` and `UserPromptSubmit` (to add context) and `Notification` (when Claude needs you). The hook receives JSON on stdin (tool name, tool input, session ID). Exit 0 means "no objection"; exit 2 means "block", and whatever you print to stderr is fed back to Claude. Configure hooks under `"hooks"` in a settings file and inspect them with `/hooks`.

### Subagents and parallel work

A **subagent** is a separate Claude instance with its own context window, system prompt and tool list, defined in Markdown under `.claude/agents/` (project) or `~/.claude/agents/` (personal). Claude delegates to it and receives a summary back. Built-in ones include **Explore** (fast read-only codebase search) and **Plan**. Use subagents for side investigations, noisy output, and independent review; they cost extra tokens, so do not use them by reflex.

For truly parallel streams, run separate sessions in **git worktrees**: `claude --worktree feature-auth` (or `-w`) creates a checkout under `.claude/worktrees/` on its own branch. List small gitignored files the worktree needs (like `.env`) in `.worktreeinclude`.

### GitHub integration

The Claude Code GitHub Action (`anthropics/claude-code-action@v1`) runs Claude Code in a workflow. In **interactive mode** it answers `@claude` mentions in issues and PR comments; with a `prompt` input it runs **automation** on any event (PR opened, nightly cron). The quickest setup is `/install-github-app` inside Claude Code, which installs the GitHub app, stores the secret and opens a PR with workflow files.

```mermaid
sequenceDiagram
  participant Dev as Developer
  participant GH as GitHub
  participant WF as Actions runner
  participant C as Claude Code
  Dev->>GH: comment mentioning @claude, add pagination to orders
  GH->>WF: issue_comment event
  WF->>C: run claude-code-action with repo checkout
  C->>C: read code, edit, run tests
  C->>GH: push branch, reply with summary
  Dev->>GH: review and merge PR
```

## Example

### 1. Explore and plan before a multi-file change

```bash
cd ~/code/shop-api
claude --permission-mode plan
```

```text
> /plan We need rate limiting on all /api routes: 100 requests per minute per API key,
  429 with a Retry-After header when exceeded. Look at how middleware is wired today
  and propose a plan. Include which tests you will add.
```

Expected result: Claude reads `src/app.ts`, the middleware folder and existing tests, and returns a numbered plan such as: (1) add `src/middleware/rateLimit.ts` using the existing Redis client, (2) register it before the router, (3) add tests for the limit, the 429 status and the `Retry-After` header, (4) document the limit in the README. No source file changes yet. Press `Ctrl+G` to tweak the plan (for example "use an in-memory store in tests"), then approve. Claude switches to an editing mode, implements, and runs the new tests:

```text
PASS  src/middleware/rateLimit.test.ts
  ✓ allows 100 requests per minute
  ✓ returns 429 on request 101
  ✓ sets Retry-After header
```

### 2. Commit team workflow to the repo: a skill, a hook and an MCP server

A slash command that fixes a GitHub issue end to end, `.claude/skills/fix-issue/SKILL.md`:

```markdown
---
name: fix-issue
description: Fix a GitHub issue by number - read it, reproduce with a failing test, fix, and open a PR. Use when asked to fix or work on an issue.
argument-hint: "[issue-number]"
disable-model-invocation: true
---

Fix GitHub issue #$ARGUMENTS.

1. Read the issue with `gh issue view $ARGUMENTS`.
2. Find the relevant code and write a failing test that reproduces it.
3. Fix the code until the test passes; run `npm test` for the whole suite.
4. Commit with message `fix: <summary> (closes #$ARGUMENTS)` and open a PR with `gh pr create --fill`.
```

Hooks in `.claude/settings.json`: format every edited file, and refuse to finish while types are broken.

```json
{
  "permissions": {
    "allow": ["Bash(npm test *)", "Bash(gh issue view *)", "Bash(npx tsc *)"]
  },
  "hooks": {
    "PostToolUse": [
      {
        "matcher": "Edit|Write",
        "hooks": [{ "type": "command", "command": "f=$(jq -r '.tool_input.file_path') && npx prettier --write --ignore-unknown \"$f\"" }]
      }
    ],
    "Stop": [
      {
        "hooks": [{ "type": "command", "command": "npx tsc --noEmit 1>&2 || exit 2" }]
      }
    ]
  }
}
```

A shared MCP server for the team, added at project scope (writes `.mcp.json`):

```bash
claude mcp add --transport http --scope project notion https://mcp.notion.com/mcp
cat .mcp.json
```

Expected output:

```json
{
  "mcpServers": {
    "notion": {
      "type": "http",
      "url": "https://mcp.notion.com/mcp"
    }
  }
}
```

Commit all three. A teammate runs `claude`, approves the project MCP server once, signs in to Notion via `/mcp`, and types:

```text
> /fix-issue 231
```

Expected result: Claude reads issue 231, writes a failing test, fixes the code, and every file it edits is auto-formatted. If it tries to finish with a type error, the `Stop` hook prints the compiler errors back to it and it keeps working until `tsc` is clean, then opens the PR.

### 3. A reviewer subagent and @claude in GitHub

`.claude/agents/security-reviewer.md`:

```markdown
---
name: security-reviewer
description: Reviews diffs for security problems (injection, auth bypass, secrets, unsafe deserialization). Use after changes to auth, input handling or data access.
tools: Read, Grep, Glob, Bash
model: sonnet
---

You are a security reviewer. Run `git diff main...HEAD`, inspect the changed code and
anything it calls, and report only real, exploitable issues with file:line, impact and
a suggested fix. Skip style comments. If you find nothing, say so.
```

```text
> use the security-reviewer subagent on this branch
```

`tools` leaves out `Edit` and `Write`, so the reviewer can look and run `git diff` but cannot change code (your Bash permission rules still apply to it). Expected result: the subagent runs in its own context and returns a short report such as "1 issue: `src/handlers/search.ts:42` builds SQL with string concatenation from `req.query.q`; use a parameterised query." Your main conversation receives only that summary.

Bring the same agent to GitHub with `.github/workflows/claude.yml`:

```yaml
name: Claude Code
on:
  issue_comment:
    types: [created]
  pull_request_review_comment:
    types: [created]
jobs:
  claude:
    if: contains(github.event.comment.body, '@claude')   # do not start runners for other comments
    runs-on: ubuntu-latest
    permissions:
      contents: write
      pull-requests: write
      issues: write
      id-token: write      # needed for the action's GitHub App authentication
      actions: read        # lets Claude read CI results
    steps:
      - uses: actions/checkout@v6
        with:
          fetch-depth: 1
      - uses: anthropics/claude-code-action@v1
        with:
          anthropic_api_key: ${{ secrets.ANTHROPIC_API_KEY }}
```

Expected result: commenting `@claude why does the checkout test fail on this PR?` starts a run; Claude reads the code (and the committed `CLAUDE.md`, skills and settings), investigates, and replies in the same thread, pushing commits if you asked for a change.

## Pitfalls

- **Skipping the plan on big changes.** Without a plan Claude may solve the wrong problem confidently. Plan mode is cheap; rewriting a wrong 20-file change is not.
- **Approving plans you did not read.** The plan is your main steering point. Edit it with `Ctrl+G` rather than correcting the implementation later.
- **Putting must-follow rules only in CLAUDE.md.** Claude may decide a guideline does not apply. Formatting, protected files and "never push to main" belong in hooks or permission rules.
- **Hooks that are slow or noisy.** A `PostToolUse` hook runs after every matching tool call; keep it fast and quiet. A `Stop` hook that can never pass will block repeatedly until Claude Code's block limit ends the turn.
- **Auto-invoked side-effect skills.** Without `disable-model-invocation: true`, Claude might start a deploy or PR skill on its own. Mark those as manual-only.
- **Forgetting worktree setup.** A new worktree has no `node_modules` or `.env`. Use `.worktreeinclude` for small files and put the install command in `CLAUDE.md`.
- **Over-permissive CI.** In GitHub Actions or `claude -p`, grant only the tools the job needs (`--allowedTools` in `claude_args`), and remember that fork PRs do not receive repository secrets.
- **Trusting a reviewer that shares your context.** A subagent or second session that did not watch the work is a better reviewer than the session that wrote it.

> **Note:** Turn every repeated correction into a committed artefact: a fact goes into `CLAUDE.md`, a procedure into a skill, a non-negotiable rule into a hook or permission rule. That is how one person's good session becomes the whole team's default.

## Revision questions

<details>
<summary>How do you enter plan mode, and what does Claude do differently in it?</summary>

Press `Shift+Tab` until plan mode is active, prefix a prompt with `/plan`, or start with `claude --permission-mode plan`. Claude reads and explores, then proposes a plan without editing source files; editing starts only after you approve.

</details>

<details>
<summary>When should a rule be a hook rather than a line in CLAUDE.md?</summary>

When it must happen every time without exception, such as formatting after edits, blocking edits to protected files, or refusing to finish while the build is broken. Hooks run deterministically; CLAUDE.md is guidance the model may judge inapplicable.

</details>

<details>
<summary>What does exit code 2 mean for a PreToolUse hook, and where does its stderr go?</summary>

It blocks the pending tool call. The stderr text is sent to Claude as feedback so it can adjust its approach.

</details>

<details>
<summary>What would happen if two Claude sessions edited the same checkout at the same time?</summary>

Their edits could overwrite each other and each would see the other's half-finished changes, causing confusing failures. Use separate worktrees (`claude -w name`) so each has its own branch and directory.

</details>

<details>
<summary>Why leave Edit and Write out of a reviewer subagent's tool list?</summary>

Least privilege: a reviewer should report, not change code. Without edit tools it cannot make accidental changes, and the damage is limited if the diff contains injected instructions.

</details>

<details>
<summary>Practical: write a PostToolUse hook entry that runs `ruff format` on any edited Python file.</summary>

```json
{
  "hooks": {
    "PostToolUse": [
      {
        "matcher": "Edit|Write",
        "hooks": [{ "type": "command", "command": "f=$(jq -r '.tool_input.file_path'); case \"$f\" in *.py) ruff format \"$f\";; esac" }]
      }
    ]
  }
}
```

</details>

## Related

- [[claude-code]]
- [[ai-native-sdlc]]
- [[agent-skills]]
- [[subagents]]
- [[mcp]]
- [[devops/ci-cd-pipelines]]
