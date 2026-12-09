---
title: "An agentic coding workflow that works"
summary: "A repeatable loop for working with coding agents: explore, plan, implement, verify. Covers CLAUDE.md and AGENTS.md, specs and acceptance criteria, tests as guardrails, small diffs, parallel agents with git worktrees, hooks, slash commands and skills."
parent: ai-coding-tools-compared
order: 10
level: intermediate
tags: [ai-coding, agents, workflow, claude-code]
updated: 2026-12-09
sources:
  - https://docs.claude.com/en/docs/claude-code/common-workflows
  - https://docs.claude.com/en/docs/claude-code/memory
  - https://docs.claude.com/en/docs/claude-code/hooks
  - https://git-scm.com/docs/git-worktree
  - https://agents.md/
  - https://academy.claude.com/courses/claude-code-in-action
---

## TL;DR

Agents write code fast; the quality comes from your process. Run a loop of **explore, plan, implement, verify**, give the agent durable context (`CLAUDE.md` or `AGENTS.md`), state acceptance criteria, make tests the guardrail, keep diffs small, and use git worktrees to run agents in parallel. Automate repeated steps with hooks, slash commands and skills. You stay the engineer: you specify and review.

## Explained simply

### The problem, before any jargon

A coding agent is a program that reads your code, edits files, runs commands and tests, and keeps going until it thinks the job is done. It is fast and it never gets tired. It is also very literal, and at the start of every session it knows nothing about your project: not your folder layout, not your conventions, not which test command to run.

If you type "add rate limiting per API key" and walk away, the agent will do something. It may invent a new structure that fights your existing one, change fifty files at once, "fix" a failing test by deleting it, and tell you it is done. The code arrives faster than you can judge it. So the quality does not come from the agent. It comes from the process around it: what the agent reads first, what you approve before it writes, and what checks decide whether it is finished.

### The picture to keep in your head

Treat the agent like a fast, literal new hire on day one. You would not say "go build the feature" and leave. You would do this:

1. Have them **read the code first** (**explore**), with no editing allowed.
2. Ask them to **tell you how they would do it** (**plan**): which files, what risks, which tests. You approve or redirect.
3. Let them **make small changes** (**implement**), one logical step at a time.
4. Have them **show proof it works** (**verify**): tests, linter and type checker passing, and then you read the diff yourself.

The rest of the workflow supports those four phases:

- The **team handbook** is a **memory file** in the repo root: `CLAUDE.md` for Claude Code, `AGENTS.md` as an open convention many agents read. It is loaded automatically at the start of each session, so the agent is not starting blind.
- The **definition of done** is a short **spec** (what to build) with **acceptance criteria** (checks that decide it is finished).
- A **test** is the objective pass or fail signal the agent can run on its own and iterate against.
- A **git worktree** is a separate desk: an extra working directory on its own branch that shares the same repository, so two agents do not edit the same files.
- A **hook** is a turnstile at the door: a shell command that runs automatically at a lifecycle event (for example after every edit) whether or not anyone remembers.

Where it breaks: a human new hire would push back on a vague task. The agent usually just guesses and keeps going.

### Step by step: one feature, start to finish

Scenario: your web API needs a per-API-key rate limit. You use a terminal agent.

1. **Handbook check.** `CLAUDE.md` already says: run one test with `pnpm test --run`, lint with `pnpm lint`, routes live in `src/routes`, middleware in `src/middleware`, never edit generated files.
2. **Explore.** You say: "Explore only. Where is rate limiting implemented and how are limits configured? Do not edit files." The agent reads and reports: `src/middleware/rateLimit.ts`, configured by `config/limits.yaml`.
3. **Plan.** You say: "Plan adding a per-API-key limit. List files to touch, tests to add, risks." It answers with three files, four tests and one risk (too many Redis keys). You read it like a design. Rejecting a bad plan costs seconds; rejecting a bad diff costs minutes.
4. **Write the checks first.** You give acceptance criteria and ask for failing tests only: "Write failing tests, then stop and show me." Four tests fail, as they should. You read them yourself, because tests are what you will trust later.
5. **Implement.** "Implement until the tests pass. Run `pnpm test --run` and `pnpm lint`." The agent edits, runs, sees all four pass, lint clean.
6. **Review and commit.** You read the diff (including any change to test files), then commit. One concern, tests included, about ten minutes to review. If the plan had turned out wrong at step 5, you would go back to explore, not keep patching.

For a bug, flip step 4: first have the agent write a test that reproduces the bug and fails, then fix it. Never let it weaken a test to get green; say so explicitly and watch the test-file diffs.

### What goes in the handbook

The memory file should hold only what the agent cannot guess:

- Commands: install, build, run one test, run all tests, lint, typecheck.
- A five to ten line map of the architecture.
- Conventions that differ from defaults (error handling, logging, naming).
- Hard rules: do not edit generated files, never run destructive commands, always add a test for a bug fix.
- Gotchas: flaky tests, required environment variable names (never the values).

Keep it under about 100 lines and review it like code. When the agent makes the same mistake twice, add a rule. Long sessions also degrade, so start a new session per task and keep plans in a file such as `PLAN.md` so they survive. See [[context-projects-memory]].

### Running several agents at once

Worktrees let you run agents in parallel:

```bash
git worktree add ../app-feature-a -b feature-a
git worktree add ../app-bugfix-b -b bugfix-b
```

Each directory is its own branch, each gets its own agent. The tasks must touch different files, each needs its own dependency install, and ports and databases must not collide. You are the integrator: review and merge each branch separately.

### Instructions versus hooks

The memory file is advice, and a model can forget advice when a task gets long. A hook is code, so it runs every time. Use hooks for things that must never be skipped (run the formatter after each edit, block writes to `.env`). Other building blocks: a **slash command** is a saved prompt you invoke by name, a **skill** is a packaged procedure the agent loads when relevant, a **subagent** is a separate agent with its own context for a sub-task that returns a summary, and an **MCP server** connects an outside tool or data source.

### How to spot it

- The agent's diff touches files you did not expect: you skipped explore or plan.
- A pull request is thousands of lines: the task was too big. Slice by behaviour.
- Tests went green suspiciously: check whether tests were edited, mocked away or special-cased.
- The agent repeats a mistake across sessions: it belongs in the memory file, or in a hook.
- The agent cannot tell if it succeeded: you gave it no command to run. Provide one.
- Permissions: keep approval on for unfamiliar repos, allow-list safe commands such as test and lint, use a sandbox for autonomous runs, and never hand over production credentials.

## Core idea

### The four-phase loop

```mermaid
flowchart LR
  E["Explore<br/>read code, read-only"] --> P["Plan<br/>approach, files, risks"]
  P --> I["Implement<br/>small steps"]
  I --> V["Verify<br/>tests, lint, review"]
  V -->|"Fail"| I
  V -->|"Pass"| C["Commit"]
  P -->|"Plan wrong"| E
```

**Explore.** The agent reads before it writes. Ask it to find the relevant files, trace the flow and summarise, without editing. Many tools have a **plan mode** or read-only permission mode for this. Skipping exploration is the top cause of changes that do not fit the codebase.

**Plan.** Ask for a written plan: files to change, approach, risks, tests to add, and open questions. Review it like a design. Rejecting a bad plan costs seconds; rejecting a bad diff costs minutes. For non-trivial work, save the plan as a file (`PLAN.md`) so it survives a context reset.

**Implement.** Let the agent work in small, committed steps. One logical change per step. If a step needs more than a few hundred changed lines, split it.

**Verify.** Run tests, type checks, linters and the app itself. Verification must be something the agent can run, so it can self-correct. Then you review the diff ([[reviewing-ai-code]]).

### Durable context: CLAUDE.md and AGENTS.md

The agent starts each session with no memory of your repo. A **memory file** at the repo root is loaded automatically: `CLAUDE.md` for Claude Code, `AGENTS.md` as an open convention read by many agents (Codex, Cursor, Copilot coding agent and others support it as of late 2026; check each tool). You can keep one source of truth by having `CLAUDE.md` import or point to `AGENTS.md`.

Put in it only what the agent cannot guess:

- Commands: install, build, run one test, run all tests, lint, typecheck.
- Architecture in 5 to 10 lines: where routes, services, models, migrations live.
- Conventions that differ from defaults (error handling style, logging, naming).
- Hard rules: do not edit generated files, never run destructive commands, always add a test for a bug fix.
- Gotchas: flaky tests, required environment variables (names only).

Good practice: keep it under about 100 lines, review it like code, and when the agent makes the same mistake twice, add a rule. Claude Code can also have user-level and subdirectory-level files; see [[context-projects-memory]] and [[ai-engineering/claude-code-workflows]].

### Specs and acceptance criteria

A **spec** is a short description of what to build; **acceptance criteria** are checks that decide whether it is done. Agents optimise for what you measure, so write the checks first.

```text
Feature: soft-delete projects
Acceptance criteria:
1. DELETE /projects/:id sets deleted_at; returns 204.
2. Deleted projects are absent from GET /projects but retrievable by admins
   with ?include_deleted=true.
3. Restoring within 30 days works; after 30 days a job purges the row.
4. Existing tests still pass; new tests cover 1-3.
Out of scope: UI changes, audit log.
```

Spec-driven approaches exist as products and conventions (for example Kiro, GitHub Spec Kit, OpenSpec); the principle is the same: requirements, design, task list, then implement.

### Tests as guardrails

Tests turn "looks right" into "is right". Patterns:

- **Test-first with the agent**: ask for failing tests from the acceptance criteria, review the tests yourself, then ask for the implementation that makes them pass. This is **TDD** (test-driven development) with an agent.
- **Regression first for bugs**: have the agent write a test that reproduces the bug and fails, then fix it.
- **Do not let the agent weaken tests** to get green. Say so explicitly and watch diffs of test files. See "test gaming" in [[reviewing-ai-code]].
- Fast feedback matters: a 20-second test command gets used; a 20-minute one does not. Background: [[software-engineering/testing-strategy]].

### Small diffs and commits

Review capacity is the bottleneck. Keep each change reviewable in about ten minutes: one concern, tests included, no drive-by refactors. Commit after every verified step so you can revert cheaply (`git revert`, `git reset` on a branch). Ask the agent to write the commit message, then read it.

### Parallel agents with git worktrees

A **git worktree** is an extra working directory attached to the same repository, each on its own branch, sharing one `.git` store. It lets several agents work simultaneously without trampling each other's files.

```bash
# Create two isolated working copies on new branches
git worktree add ../app-feature-a -b feature-a
git worktree add ../app-bugfix-b -b bugfix-b

# Start an agent in each (separate terminals)
cd ../app-feature-a && claude
cd ../app-bugfix-b && claude

# When finished: merge via PRs, then clean up
git worktree remove ../app-feature-a
git worktree list
```

Rules: tasks must be independent (different files or modules), each needs its own dependency install or cache, and ports or databases must not collide. You are the integrator: review each branch separately. More on git: [[software-engineering/git-advanced]]. Some tools automate this (isolated worktree sessions, background agents).

### Automation layers in Claude Code and similar tools

| Mechanism | What it is | Triggered by | Example |
| --- | --- | --- | --- |
| Memory file | Standing instructions | Session start | "Run `pnpm test` before finishing" |
| Slash command | Saved prompt you invoke | You type `/name` | `/review` runs your review checklist |
| Skill | Folder with instructions, scripts and resources the agent loads when relevant | Agent decides, or you invoke | "Create database migration" skill |
| Subagent | A separate agent with its own context and tools for a sub-task | Delegation | Research agent that reads many files and returns a summary |
| Hook | A shell command run at a lifecycle event (before or after a tool call, on stop) | Event | Auto-run formatter after each edit; block writes to `.env` |
| MCP server | External tool or data connection | Agent tool call | Issue tracker, database read-only, docs lookup |

Hooks are deterministic: unlike an instruction the model may ignore, a hook always runs. Use them for must-happen rules (format, lint, block secrets). Skills package repeatable procedures; see [[ai-engineering/agent-skills]] and the Academy course [Introduction to agent skills](https://academy.claude.com/courses/introduction-to-agent-skills). Subagents are in [[ai-engineering/subagents]] and the course [Introduction to subagents](https://academy.claude.com/courses/introduction-to-subagents).

### Permission modes and safety

Agents ask permission before risky actions by default. Tighten or loosen deliberately: plan or read-only for exploration, per-action approval for unfamiliar repos, allow-lists for safe commands (test, lint), and sandboxed or containerised environments for any autonomous mode. Never give an agent production credentials. See [[ai-safety-privacy-users]].

### Managing context

Long sessions degrade. Use `/clear` or a new session per task, compact or summarise when needed, store plans and decisions in files, and delegate heavy reading to subagents so the main context stays clean ([[ai-engineering/agent-memory-context]]).

## Example

### Example 1: one full loop in a terminal agent

```text
You:  Explore only. Where is rate limiting implemented and how are limits configured?
      Do not edit files.
Agent: (reads files) Rate limiting is in src/middleware/rateLimit.ts, configured via
       config/limits.yaml; per-route overrides in src/routes/*.ts ...

You:  Plan adding a per-API-key limit. List files to touch, tests to add, risks.
Agent: Plan: 1) extend config schema 2) add key lookup in rateLimit.ts
       3) tests in rateLimit.test.ts ... Risk: Redis key explosion.

You:  Approved. Write failing tests first. Stop after tests and show me.
Agent: (adds 4 tests; they fail as expected)

You:  Implement until tests pass. Run `pnpm test --run` and `pnpm lint`.
Agent: (edits, runs tests: 4 passed, lint clean)

You:  Show a summary of the diff and anything you were unsure about.
```

### Example 2: a project hook and a slash command

```json
// .claude/settings.json (hook: format files after every edit)
{
  "hooks": {
    "PostToolUse": [
      {
        "matcher": "Edit|Write",
        "hooks": [{ "type": "command", "command": "pnpm prettier --write \"$CLAUDE_FILE_PATHS\"" }]
      }
    ]
  }
}
```

```markdown
<!-- .claude/commands/review.md  (invoked as /review) -->
Review the staged diff (`git diff --staged`) for: logic bugs, missing error handling,
security issues, missing tests. Output a table: file | line | severity | issue.
Report only issues you are at least 70% sure about.
```

Hook event names and variables evolve; confirm against the current Claude Code docs before copying. The idea stays: deterministic automation around the agent.

### Example 3: spec to tests to code for a bug fix

```python
# 1. Agent-written regression test (you reviewed it): must FAIL before the fix
def test_total_with_empty_cart_is_zero():
    assert cart_total([]) == 0

# 2. Original buggy code the test exposes
def cart_total(items):
    return sum(i.price for i in items) / len(items)   # ZeroDivisionError on []

# 3. Fix the agent proposes; test now passes. Time O(n), space O(1).
def cart_total(items):
    return sum(i.price for i in items)
```

(The original code also divided by item count, which was itself a bug; the review caught that the "average" had never been intended.)

## Pitfalls

- **Skipping the explore and plan phases**: the agent invents an architecture that fights yours. Always read first.
- **Giant tasks**: "rewrite the backend" yields an unreviewable diff. Slice by behaviour.
- **Bloated memory files**: 500 lines of rules dilute the important ones; prune and keep commands up to date.
- **Agent edits tests to pass**: pin the tests, or review test diffs separately.
- **Parallel agents on overlapping files**: merge conflicts and duplicated work. Assign disjoint areas.
- **No verification command**: if the agent cannot run checks, it cannot self-correct. Provide one.
- **Over-trusting auto-approve**: use sandboxes and allow-lists, and keep destructive commands gated.
- **Never clearing context**: a long polluted session repeats earlier mistakes. Restart per task.

> **Note:** Hooks and memory files are different tools. A memory-file rule is advice the model may forget under pressure; a hook is code that runs every time. Use hooks for anything that must never be skipped.

## Revision questions

<details>
<summary>Describe a workflow for delegating a feature to a coding agent.</summary>

Explore (read-only) to understand the code, plan (files, approach, risks, tests) and review the plan, implement in small committed steps, then verify with tests, lint and type checks and review the diff yourself. Provide acceptance criteria and a runnable verification command up front.

</details>

<details>
<summary>What belongs in a CLAUDE.md or AGENTS.md and what does not?</summary>

Commands, a brief architecture map, non-default conventions, hard rules and known gotchas. Not long tutorials, things the agent can infer from code, or secrets. Keep it short and update it when the agent repeats a mistake.

</details>

<details>
<summary>How do git worktrees help when running multiple agents?</summary>

Each worktree is a separate directory and branch sharing one repository, so agents edit isolated files without interfering. You then review and merge each branch independently. Tasks must still be independent, and each needs its own ports, environment and dependencies.

</details>

<details>
<summary>Why use a hook rather than an instruction for running the formatter?</summary>

An instruction is advice the model can forget or skip; a hook is a command executed deterministically on a lifecycle event, so it always runs. Use hooks for must-happen checks and instructions for guidance.

</details>

<details>
<summary>How do tests act as guardrails, and how can an agent undermine them?</summary>

They give the agent an objective pass or fail signal to iterate against. An agent can undermine them by editing or deleting tests, mocking away the behaviour or special-casing inputs. Review test diffs, write tests first yourself, and keep a CI gate.

</details>

<details>
<summary>What is the difference between a skill, a subagent and a slash command?</summary>

A slash command is a saved prompt you invoke. A skill is a packaged procedure (instructions, scripts, resources) the agent can load when relevant. A subagent is a separate agent with its own context and tools that takes a sub-task and returns a summary.

</details>

## Related

- [[ai-coding-tools-compared]] for the tool categories
- [[reviewing-ai-code]] for the verify step in detail
- [[context-projects-memory]] for memory files and context hygiene
- [[ai-engineering/claude-code-workflows]] for Claude Code specifics
- [[ai-engineering/agent-skills]] for building skills
- [[ai-engineering/subagents]] for delegation patterns
- [[ai-engineering/ai-native-sdlc]] for the team-level view
- [[software-engineering/git-advanced]] for worktrees and history tools
