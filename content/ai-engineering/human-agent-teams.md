---
title: "Working with agents as a team"
summary: "How to delegate to AI agents, split roles between people and agents, review their work, and grant autonomy gradually. Covers single-player vs multiplayer AI, written goals, information access and trust."
parent: agents
order: 40
level: beginner
tags: [agents]
updated: 2026-12-09
sources:
  - https://academy.claude.com/courses/building-effective-human-agent-teams
  - https://code.claude.com/docs/en/best-practices
  - https://code.claude.com/docs/en/how-claude-code-works
  - https://code.claude.com/docs/en/permission-modes
  - https://www.anthropic.com/engineering/claude-code-best-practices
---

## TL;DR

Treat an AI agent like a fast, capable new teammate: give it a clear goal, the context it needs in writing, a defined role, and a way to check its own work. Keep people in charge of decisions that need judgement and accountability. Start with low autonomy (the agent drafts, a person decides) and widen it only as the agent proves reliable on that kind of task. Teams that write things down and work in shared spaces get far more out of agents than individuals prompting alone.

## Explained simply

### The problem, before any jargon

An AI **agent** is a model that can use tools on its own, in a loop, to finish a multi-step job: read files, run commands, open a pull request, write a report. That is more than a chatbot answering a question. Once software is doing real work that other people depend on, a new kind of problem appears, and it is a management problem rather than a technical one.

Typical ways it goes wrong: someone asks the agent to "fix the signup bug" and it confidently fixes the wrong thing. Nobody knows whether the agent or a colleague was supposed to write the release notes, so both do or neither does. The agent cannot follow a team rule because the rule lives only in someone's head. Someone gives it permission to deploy in week one, and a small mistake reaches every customer before anyone notices. None of these is about the model being weak. They are what happens when a very fast new teammate joins a team with no structure.

### The picture to keep in your head

Imagine a busy restaurant that hires a brilliant, tireless kitchen assistant who has never worked there before.

- The assistant can only cook from what is posted on the wall. Recipes and house rules that exist only in the head chef's memory might as well not exist. This is **information access**: for an agent, context must be written down in a shared place it can read.
- Each station has a named owner: the assistant, a cook, or "assistant prepares, cook approves". These are **clear roles**.
- On the board it says "100 covers tonight, a food critic at table 7". That shared, written goal is the **north star**. Knowing it, the assistant might notice the critic's dish is running late without being told to look.
- At first the head chef tastes every sauce before it leaves the kitchen. After a week of perfect sauces, they taste only a few. After a burnt batch, they go back to tasting every one. This is **gradual autonomy**: freedom that grows with a track record and shrinks after a costly mistake.
- The head chef still writes the menu and answers for every plate. People keep **accountability** and the decisions that need judgement.

Where the analogy breaks: a human assistant remembers yesterday's lesson. An agent often starts each session fresh, so a lesson only sticks if you write it into its shared instructions (for example a project `CLAUDE.md` file).

### Step by step: delegating one bug fix

Here is a realistic scenario using the topic's example: new users on mobile Safari see a blank page after submitting the signup form, and a marketing email goes out Thursday.

1. **Decide whether to delegate.** The task is well specified (a known symptom), checkable (a test can reproduce it), and recoverable (the fix lands on a branch, not in production). Good candidate.
2. **Write the brief, not just the wish.** "Fix the signup bug" becomes five parts: the **goal** (signup works on Safari before Thursday), the **context** (form in `src/signup/`, handler in `api/users.ts`, error reports in issue #412), the **definition of done** (a failing test that reproduces the bug, then a fix, then `npm test` green with the output shown), the **boundaries** (do not change the database schema; stop and ask if the fix needs other folders), and the **deliverable** (a branch plus a short root-cause summary).
3. **Let the agent work out how.** It searches the two folders, writes a test that fails, fixes the code and reruns the suite.
4. **It reports with evidence.** Something like: "Root cause: `FormData` field name mismatch on Safari; added test `signup.safari.test.ts`; 128 tests passed", plus the test output.
5. **Review against the spec.** A person reads the diff and the test output, not just the summary. For bigger changes, a second reviewer (another person, or a fresh agent session that did not see how the code was written) checks it.
6. **Close the loop.** If the agent had made a mistake the team has corrected before, someone writes the rule into the shared instructions so it does not happen again.

| Step | Who | What changes if it is skipped |
| --- | --- | --- |
| Brief | Person | Agent stops when work merely looks done |
| Work | Agent | (this is the part that saves time) |
| Evidence | Agent | "All tests pass" cannot be trusted |
| Review | Person | Errors ship at machine speed |
| Lessons written down | Person | Same mistake next week |

### The three ways to split a job

Every recurring job falls into one of three modes, and it is worth naming which one in writing:

- **Human-led**: a person does the work and asks the agent for help. Use it for negotiation, hiring, anything sensitive.
- **Agent drafts, human decides**: the agent produces a draft and a named person edits and approves it. Release notes and weekly reports fit here.
- **Agent-led**: the agent acts on its own within limits and people spot-check. Formatting, labelling issues and nightly test runs fit here.

Things that are irreversible, high-stakes or need values-based judgement (production releases, money, messages to customers) keep a human sign-off.

### How trust grows

Trust is earned per kind of task, not once for everything. A common ladder is: the agent **suggests**, then **drafts**, then **acts with approval**, then **acts and reports**. Move up on evidence (for example ten drafts in a row that needed no real edits) and step down straight after a costly mistake. Tools can enforce this. In Claude Code, a committed settings file can start the agent in plan mode (it proposes but does not edit), later allow edits and `npm test` without asking, and always deny `git push` or reading `.env`. Because the file is reviewed like code, everyone can see when autonomy changed and why.

### How you will use this

- Before delegating, check the task is specified, checkable and recoverable.
- Write briefs with goal, context, definition of done, boundaries and deliverable.
- Keep goals, decisions and conventions in shared written places the agent can read.
- Name an owner and a mode for each recurring job.
- Ask for evidence (commands and output), review against the requirements, and write repeated corrections into shared instructions.
- Widen autonomy per task type only when the track record supports it.

## Core idea

### From single-player to multiplayer AI

- **Single-player AI**: one person chats with an assistant in a private window. Knowledge stays in that chat; the rest of the team never sees it.
- **Multiplayer AI**: an agent works *inside the team's shared space* (a channel, a repo, a project board). It sees the same goals, documents and conversations as everyone else, takes assignments from several people, and its output is visible to all.

The jump matters because an **agent** (a model that uses tools in a loop to complete multi-step tasks, see [[agents]]) does real work: it opens pull requests, drafts reports, runs analyses on a schedule. Once that work affects other people, it needs the same structure any team member needs.

### Four ingredients of a healthy human-agent team

| Ingredient | What it means | Why it matters more with agents |
| --- | --- | --- |
| **Clear roles** | Every recurring job has an owner: a named person, the agent, or both (agent drafts, person decides) | Agents work fast; unclear ownership means fast work on the wrong thing |
| **A written north star** | A short, written goal and deadline the whole team (agent included) can read | An agent that knows the goal can spot useful work nobody assigned, like flagging a metric dip |
| **Right information access** | Context lives in shared, written places the agent can read | For an agent, knowledge that is only in someone's head does not exist |
| **Trust built gradually** | Autonomy grows with demonstrated reliability | Mistakes repeat at machine speed if autonomy outruns evidence |

People always set the north star and keep final accountability. The agent can propose, draft and execute; it does not decide what the team is for.

### What to delegate

A task is a good candidate for an agent when it is:

- **Well specified**: you can describe what "done" looks like.
- **Checkable**: there is a test, a review, a metric or a quick human glance that tells you whether it worked.
- **Recoverable**: mistakes can be undone (a draft, a branch, a reversible change).
- **Repetitive or time-consuming** relative to how hard it is to check.

Keep with people (or require human sign-off on) tasks that are irreversible, high-stakes, politically sensitive, or need values-based judgement: hiring decisions, production releases, messages to customers, spending money.

### Three ways to split a job

| Mode | Who does what | Example |
| --- | --- | --- |
| **Human-led** | Person does the work, agent assists on request | Negotiating a contract |
| **Agent drafts, human decides** | Agent produces a draft or proposal; a person reviews, edits and approves | Release notes, PR fixes, weekly report |
| **Agent-led** | Agent acts on its own within limits; people spot-check | Formatting, triaging labels, nightly test runs |

### Gradual release of autonomy

Trust is earned per task type, not globally. A typical ladder:

```mermaid
stateDiagram-v2
  [*] --> Suggest
  Suggest --> Draft: good suggestions
  Draft --> ActWithApproval: drafts rarely need edits
  ActWithApproval --> ActAndReport: approvals become rubber stamps
  ActAndReport --> ActWithApproval: a costly mistake
  Draft --> Suggest: repeated errors
  note right of ActAndReport : Spot-check and keep an audit trail
```

Move up when the evidence says so (for example ten consecutive drafts needed no meaningful edits) and move down immediately after a costly mistake. Tools support this directly: in Claude Code, for instance, you can start in **plan mode** (proposes, does not edit), move to **accept edits**, then pre-approve specific commands with permission rules.

### Delegating well: the brief

A good delegation message to an agent looks like a good message to a contractor:

1. **Goal**: what outcome you want and why.
2. **Context**: where the relevant code, docs or data live; constraints.
3. **Definition of done**: how to verify it (a test command, a checklist, an example of good output).
4. **Boundaries**: what not to touch, when to stop and ask.
5. **Deliverable format**: PR, Markdown summary, table.

You do not need to dictate every step. Agents are good at figuring out *how*; they need you for *what* and *why*.

### Reviewing agent work

- **Ask for evidence**, not claims: the command it ran and the output, a screenshot, the diff. "All tests pass" alone tells you little.
- **Use an independent reviewer** for important work: a different person, or a fresh agent session that did not see how the work was produced.
- **Review against the spec**, not your taste: check requirements and edge cases; skip style nits a linter can catch.
- **Close the loop**: when the agent repeats a mistake, write the fix into its shared instructions (for example a project `CLAUDE.md`) so the whole team benefits.

```mermaid
flowchart LR
  G["North star (people)"] --> P["Plan and roster"]
  P --> A["Agent drafts or acts"]
  A --> V{"Check: tests, review, metric"}
  V -->|Pass| S["Ship or publish"]
  V -->|Fail| F["Feedback written down"]
  F --> A
  S --> L["Lessons into shared instructions"]
  L --> P
```

## Example

### 1. A delegation brief (worked scenario)

Weak request:

```text
Fix the signup bug.
```

Strong brief to an agent such as Claude Code:

```text
Goal: new users on mobile Safari see a blank page after submitting the signup form.
We need signup working before Thursday's marketing email.

Context: the form is in src/signup/, the API handler in api/users.ts.
Error reports are in issue #412 (pasted below). Do not change the database schema.

Done means: a failing test that reproduces the bug, then a fix that makes it pass,
and `npm test` green. Show me the test output.

Stop and ask if the fix needs changes outside src/signup/ or api/users.ts.
Deliver as a branch with a short summary of the root cause.
```

Expected outcome: the agent searches the two folders, writes a reproducing test, fixes the code, runs the suite and reports something like "Root cause: `FormData` field name mismatch on Safari; added test `signup.safari.test.ts`; 128 tests passed." You review the diff and the test output, not just the summary.

### 2. A roster for a launch week

The team writes the north star and a roster in a shared doc the agent can read:

```markdown
North star: launch the CSV export feature to all paid users by Friday 17:00,
with fewer than 5 support tickets in the first 48 hours.

| Job                         | Lead    | Mode                       | Cadence      | Check                  |
|-----------------------------|---------|----------------------------|--------------|------------------------|
| Release notes               | Agent   | Agent drafts, Priya decides | Once, Wed    | Priya edits and approves |
| Support macro answers       | Agent   | Agent drafts, Tom decides   | Daily        | Tom spot-checks 5      |
| Error dashboard watch       | Agent   | Agent-led, reports         | Hourly       | Alerts to #launch      |
| Go/no-go decision           | Maya    | Human-led                  | Thu 16:00    | Team review            |
| Customer email              | Priya   | Human-led, agent proofreads | Once, Fri    | Legal sign-off         |
```

Expected outcome: everyone can see who owns what. Because the agent knows the goal ("fewer than 5 tickets"), it can raise unassigned but useful work, for example: "Error rate for exports over 10k rows doubled since 14:00; here is the likely cause and a draft fix," instead of only doing its listed jobs.

### 3. Encoding gradual autonomy in Claude Code settings

Autonomy can be written down as configuration rather than left to habit. Stage 1, the agent only plans:

```json
{
  "permissions": {
    "defaultMode": "plan"
  }
}
```

Stage 2, after a few good weeks, the agent may edit and run the test suite, but never push or touch secrets:

```json
{
  "permissions": {
    "defaultMode": "acceptEdits",
    "allow": ["Bash(npm test *)", "Bash(npm run lint *)"],
    "deny": ["Bash(git push *)", "Read(./.env)", "Edit(./.env)"]
  }
}
```

Save the file as `.claude/settings.json` in the repo so the whole team shares the same policy.

```bash
claude            # start a session in the repo
> /permissions    # shows each rule and which settings file it came from
```

Expected behaviour: in stage 1 Claude reads code and proposes a plan without editing source files. In stage 2 it edits files and runs `npm test` without asking, but any `git push` is refused and `.env` stays unreadable, whatever the prompt says. Moving between stages is a reviewed change to a committed file, so the team can see when and why autonomy changed.

## Pitfalls

- **Delegating without a definition of done.** The agent stops when the work *looks* finished. Give it a test, checklist or example so it can check itself.
- **Knowledge only in people's heads or private chats.** If the agent cannot read it, it cannot use it. Move decisions, conventions and goals into shared, written places.
- **Unclear ownership.** "The AI will handle it" is not a role. Name the person who decides and the person accountable for each job.
- **Granting full autonomy on day one.** Start with drafts and approvals; expand per task type based on evidence.
- **Rubber-stamp reviews.** Approving without reading is worse than no review because it creates false confidence. Ask for evidence and review against the spec.
- **Not feeding mistakes back.** If you correct the same thing twice, write it into shared instructions or turn it into an automated check.
- **Letting agents make value judgements.** Priorities, trade-offs that affect people, and anything irreversible stay with humans.
- **Measuring only speed.** Track rework, escaped defects and review load too; faster output that needs heavy rework is not a win.

> **Note:** Autonomy should follow evidence. Give an agent as much freedom as its track record on *that kind of task* justifies, and keep a person accountable for every decision that needs judgement.

## Revision questions

<details>
<summary>What is the difference between single-player and multiplayer AI?</summary>

Single-player AI is one person using an assistant privately; knowledge stays in that chat. Multiplayer AI is an agent working in the team's shared space with access to shared goals and documents, taking work from several people, with its output visible to everyone.

</details>

<details>
<summary>Why does a written north star make an agent more useful?</summary>

An agent that knows the goal can judge which work helps and can proactively surface useful tasks no one assigned. Without it, the agent can only execute the literal instructions it was given.

</details>

<details>
<summary>Which properties make a task a good candidate for delegation to an agent?</summary>

It is well specified, its result can be checked, mistakes are recoverable, and the time saved is large compared with the effort to verify it.

</details>

<details>
<summary>What would happen if a team gave an agent permission to deploy to production on its first week?</summary>

Any misunderstanding or bug would reach users immediately and could repeat quickly, with no evidence yet that the agent handles this task well. Trust should be built first through drafts and approvals.

</details>

<details>
<summary>How should you review an agent's claim that "all tests pass"?</summary>

Ask for the exact command and its output (or run it), and for important changes use an independent reviewer that did not see how the work was produced, checking against the requirements.

</details>

<details>
<summary>Practical: rewrite "Make the dashboard faster" as a delegation brief.</summary>

Something like: "Goal: the sales dashboard takes 8 s to load; get it under 2 s for the default date range. Context: queries are in `reports/sales.sql`, the page in `web/dashboard/`. Done: measure before and after with `npm run perf:dashboard`, show both numbers, all tests green. Do not change the public API. Ask before adding new infrastructure. Deliver a PR with a summary of what changed."

</details>

## Related

- [[agents]]
- [[agent-patterns]]
- [[agent-safety]]
- [[ai-fluency]]
- [[ai-native-sdlc]]
- [[claude-code-workflows]]
