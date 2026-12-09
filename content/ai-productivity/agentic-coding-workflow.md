---
title: "An agentic coding workflow that works"
summary: "A repeatable loop for working with coding agents: explore, plan, implement, verify. Covers CLAUDE.md and AGENTS.md, specs and acceptance criteria, tests as guardrails, small diffs, parallel agents with git worktrees, hooks, slash commands and skills."
parent: ai-coding-tools-compared
order: 10
level: intermediate
tags: [ai-coding, agents, workflow, claude-code]
updated: 2026-12-08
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

## Explained simply

Treat the agent like a fast, literal new hire. On day one you would not say "go build the feature". You would have them read the code first (explore), tell you how they would do it (plan), make small changes (implement) and show that the tests pass (verify). You would give them a team handbook (`CLAUDE.md`), a clear definition of done (acceptance criteria), and a separate desk for each new hire so they do not edit the same file (worktrees). Automatic checks that always run (hooks) are the building's turnstiles: nobody has to remember them.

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
