---
title: "Orchestrating AI as a core skill"
summary: "Specifying work for agents, decomposing tasks, verifying output, building small internal AI tools and measuring productivity honestly. How to be the engineer who directs and checks AI rather than competes with it."
parent: durable-skills-map
order: 60
level: intermediate
tags: [career, ai, agents, productivity]
updated: 2026-12-09
sources:
  - https://academy.claude.com/courses/ai-fluency-framework-foundations/the-4d-framework
  - https://metr.org/blog/2025-07-10-early-2025-ai-experienced-os-dev-study/
  - https://blog.google/technology/developers/dora-report-2025/
  - https://www.anthropic.com/research/impact-software-development
  - https://docs.claude.com/en/docs/claude-code/overview
---

## TL;DR

**AI leverage** is the ability to get reliably good results from AI tools and agents: choosing what to delegate, specifying it precisely, breaking it into checkable steps, verifying outputs, and measuring whether it actually helped. The evidence on productivity is mixed and depends on the task and the person, so the skill is as much about judgement and verification as about prompting.

## Explained simply

### The problem, before any jargon

AI coding tools can produce a lot of code very quickly. That sounds like pure good news, but it moves the hard part. Typing used to be the slow step. Now the slow steps are knowing what you actually want, explaining it clearly, and checking that what came back is right. If you skip those, you get wrong answers faster than before.

Evidence on whether AI makes engineers faster is mixed. In a 2025 controlled study by METR, 16 experienced open-source developers worked on 246 real tasks in their own large repositories, with and without AI tools. They took about 19% longer with AI, and still believed they had been faster. That study is one setting (experienced people, familiar code, early-2025 models), so it is not a verdict on every team. The lesson is narrower: your feeling of speed is not a measurement, and results depend on the task, the person and the habits around the tool.

**AI leverage** is the skill of getting reliably good results from AI tools: choosing what to hand over, describing it well, splitting it into checkable steps, verifying the result, and measuring whether it helped.

### The picture to keep in your head

Imagine you are a head chef with a very fast, very eager kitchen assistant. The assistant never gets tired, but sometimes misreads a recipe and then says "done!" with total confidence.

- **Delegation** is deciding which dishes the assistant prepares and which you cook yourself. Chopping onions: delegate. A dish for a guest with a serious allergy: you watch closely or do it yourself.
- **Description** is the recipe card you write. "Make something nice with chicken" gets a random dish. "Roast chicken, no nuts, ready by 7, here is last week's card" gets what you wanted.
- **Discernment** is tasting before the plate leaves the kitchen. You also check the process: did the assistant skip a step?
- **Diligence** is that your name is on the restaurant door. If a bad dish goes out, the customer blames you, not the assistant.

Together these are the "4 Ds" of Anthropic's AI Fluency framework. The analogy breaks in one place: a human assistant learns from mistakes over weeks, while an AI tool starts each session with only what you tell it. So your written context matters more.

### Step by step: handing off one real task

Take a ticket: "Clients with 10,000 or more orders time out on `GET /orders`. Add pagination." Here is how the four Ds look on this one task.

1. **Delegate or not?** Ask two questions. Is there a clear, checkable result? Yes: a test can say whether pages come back correctly. What does a silent mistake cost? Medium: wrong pages would confuse clients but not lose money. Decision: delegate, with tight review and small steps. (If the answer to the first question were "no", you would clarify the goal yourself first.)
2. **Describe it.** Write a short spec with six parts: the goal and why (stop timeouts for big customers), the context (which files, the architecture note on cursors), constraints (keep the response backwards compatible, no new dependencies, do not edit migrations), acceptance criteria (tests pass for first page, last page and invalid cursor), an example of the style you want, and a stopping point ("propose a plan and wait for my approval").
3. **Decompose.** Ask for a plan first and read it. Then run it as small steps, each with its own test: step 1 adds the cursor field and tests, step 2 changes the query, step 3 updates the API spec. Small steps fail in small, visible ways.
4. **Verify, cheapest check first.** Run the type checker and linter. Run the tests, and confirm the new tests fail before the change and pass after (a test that never fails proves nothing). Read the whole diff: any unrelated edits, deleted tests, loosened assertions? Start the app and request page one and the last page by hand. Check that the query uses the existing index by looking at its plan.
5. **Take responsibility.** You merge it, you explain it in the pull request, and you are the one paged if it breaks. If you cannot explain a changed file in one sentence, you are not done reviewing.

The rule behind step 4: never accept a claim without an artefact. "I fixed it" is a claim. A test run, a log or a diff is an artefact.

### Common ways AI output goes wrong

Knowing the usual failures tells you where to look:

- It invents functions, parameters or package names that do not exist.
- It writes tests that check what the code does instead of what it should do, so they pass while the behaviour is wrong.
- It swallows errors silently, or changes more files than you asked.
- It uses an outdated library style, and explains it fluently even when wrong.

Fluent tone is not evidence. A confident explanation costs the model nothing.

### Measuring honestly

Because feelings mislead (as the METR result shows), measure. Compare similar tasks with and without AI: time to a merged pull request, review rounds, bugs found within 14 days. Watch quality alongside speed (rollbacks, incidents), and watch review load: if pull requests double, your reviewers become the bottleneck. Beware counting lines generated or suggestions accepted. When a number becomes the goal, people optimise the number instead of the result (Goodhart's law). A simple experiment is to alternate comparable tickets with and without AI for two weeks and compare medians, treating small samples as hints and not proof.

The 2025 DORA report (Google Cloud) describes AI as an amplifier: it magnifies good engineering practice and also magnifies mess. If your team has no tests and unclear tickets, AI will not fix that.

### How you will use this

- Before delegating, ask: can I tell correct from plausible here? If not, learn the area first.
- Write the spec as if for a new junior colleague: goal, context, constraints, checkable acceptance criteria. See [[communication-for-engineers]].
- Ask for a plan before code, and keep steps small enough to review in minutes.
- Keep a verification checklist and use it on every AI diff.
- Start building internal tools small: a task done weekly by several people, read-only first, with logging and a human approval step for anything that writes.
- Keep practising fundamentals yourself. You cannot review what you cannot understand.

## Core idea

### What the evidence says (as of December 2026)

Be sceptical of both hype and doom. A few dated data points:

- **METR randomized controlled trial (published July 2025):** 16 experienced open-source developers completed 246 real tasks in their own mature repositories, with and without AI tools (early-2025 models). They took about 19% longer with AI, while believing they had been faster. Authors caution this is a specific setting, with experienced maintainers on familiar large codebases, and tools and models have improved since.
- **DORA 2025 report (Google Cloud, September 2025):** AI adoption among surveyed developers was very high, and the report frames AI as an **amplifier**: it magnifies the strengths of high-performing organisations and the dysfunctions of struggling ones, rather than fixing process problems.
- **Anthropic research on software development (2025):** analysis of Claude Code usage found a large share of interactions were automation-style (delegating a task), with a notable software-development concentration. Read the article for the exact breakdown and methodology.

Takeaway: outcomes depend on task type, codebase familiarity, verification discipline and team process. Measure in your own context (see below). Related labour-market context: [[ai-and-the-job-market]].

### The 4D framework as a map

Anthropic's AI Fluency framework (taught free at Claude Academy, "AI Fluency: Framework and Foundations") names four competencies:

| D | Meaning | In engineering |
| --- | --- | --- |
| **Delegation** | Deciding what to do yourself, what with AI, and how. | Pick tasks that are well-specified, verifiable and low-blast-radius first. |
| **Description** | Communicating the goal, context and constraints clearly. | Specs, acceptance criteria, examples, repo instructions. |
| **Discernment** | Evaluating outputs and the process critically. | Read the diff, run tests, check claims. |
| **Diligence** | Taking responsibility: ethics, safety, transparency. | Data privacy, licensing, disclosure, accountability. |

Course: https://academy.claude.com/courses/ai-fluency-framework-foundations/the-4d-framework. See also [[ai-engineering/ai-fluency]].

### Delegation: what to hand to an agent

```mermaid
flowchart TD
  T["Task"] --> Q1{"Clear spec and checkable result?"}
  Q1 -- "No" --> H["Clarify yourself first"]
  Q1 -- "Yes" --> Q2{"Cost of a silent mistake?"}
  Q2 -- "High" --> R["Delegate with tight review, small steps"]
  Q2 -- "Low" --> A["Delegate, spot-check, run tests"]
```

Good candidates: boilerplate, tests for existing behaviour, refactors with strong test coverage, migrations with verifiable output, exploring unfamiliar code, writing scripts, documentation drafts, first-pass code review. Poor candidates: ambiguous product decisions, security-sensitive logic without expert review, work where you cannot tell correct from plausible, tasks where you want to learn the skill yourself.

### Description: specifying work for agents

A good agent task has:

1. **Goal and why** (the outcome, not only the steps).
2. **Context**: relevant files, architecture notes, conventions. In tools like Claude Code this lives in a project instruction file (for example CLAUDE.md) so you stop repeating yourself; see [[ai-engineering/claude-code]].
3. **Constraints**: do not touch X, keep public API stable, no new dependencies, performance budget.
4. **Acceptance criteria** that can be checked: failing test now passes, command output, screenshot.
5. **Examples** of desired style or a similar existing implementation.
6. **Scope and stopping point**: what to do, what to ask about, when to stop.

This is the same skill as writing a clear ticket for a junior colleague; see [[communication-for-engineers]].

### Decomposition

Large goals fail when delegated whole. Break them into steps that are each small, independent where possible, and verifiable:

```mermaid
flowchart LR
  G["Goal"] --> P["Plan reviewed by you"]
  P --> S1["Step 1 + test"]
  S1 --> S2["Step 2 + test"]
  S2 --> S3["Step 3 + test"]
  S3 --> V["Integration check"]
```

Patterns: **plan first, then implement** (ask for a plan, edit it, then execute); **test-first** (write or have the agent write failing tests, then make them pass); **small PRs** (one concern each); **parallel agents** on independent subtasks with separate branches or worktrees; **explore then commit** (use read-only exploration to understand before changing). Workflow detail: [[ai-productivity/agentic-coding-workflow]] and [[ai-engineering/agents]].

### Discernment: verification and evaluation

Verification is where leverage is won or lost. Layers, cheapest first:

| Layer | What it catches | Example |
| --- | --- | --- |
| **Compiler, linter, type check** | Syntax, types, obvious misuse | `tsc --noEmit`, `ruff` |
| **Tests** (existing and new) | Behavioural regressions | `pytest -q` |
| **Reading the diff** | Wrong approach, unrelated changes, hidden costs | PR review |
| **Running it** | Real behaviour, UI problems | Start the app, hit the endpoint |
| **Property and edge tests** | Boundary and invalid input | Empty list, unicode, time zones |
| **Security and dependency checks** | Vulnerable or invented packages | audit tools, SAST |
| **Independent second opinion** | Blind spots | Another model or colleague reviews |

Typical AI failure modes: invented APIs or package names, tests that assert the implementation instead of the requirement, silently swallowed errors, over-broad changes, outdated library usage, confident explanations that are wrong. A rule: **never accept a claim without an artefact** (a test run, log, or diff). Details: [[ai-productivity/reviewing-ai-code]].

For AI features you build (not only use), the discipline is **evals**: a set of test cases with expected behaviour you run on every prompt or model change. See [[ai-engineering/evals]].

### Building internal AI tools

Often the highest leverage is automating repeated team chores. Types of internal tools:

| Type | What it is | Example |
| --- | --- | --- |
| **Prompt template / saved command** | A reusable prompt with fill-in slots. | "Draft release notes from merged PRs since tag". |
| **Skill or custom instruction pack** | Packaged instructions and scripts an agent loads when relevant. | Team runbook for incident triage; see [[ai-engineering/agent-skills]]. |
| **MCP server** | A standard connector exposing your systems (tickets, logs, docs) to AI clients. | Read-only server for internal service catalogue; see [[ai-engineering/mcp]]. |
| **Workflow automation** | Triggered pipelines with an LLM step. | New bug report is triaged and labelled; see [[ai-productivity/ai-automation-workflows]]. |
| **Retrieval assistant (RAG)** | Chatbot over internal docs. | On-call helper over runbooks; see [[ai-engineering/advanced-rag]]. |
| **Autonomous agent** | Plans and acts over many steps. | Dependency-update agent that opens PRs; needs guardrails ([[ai-engineering/agent-safety]]). |

Start narrow: pick a task done weekly by several people, make it read-only first, add logging, add a human approval step for anything that writes, and write a small eval. Security rules: least privilege credentials, no secrets in prompts, treat retrieved text as untrusted (prompt injection), keep an audit log.

### Measuring productivity honestly

Self-reports are unreliable (METR found developers misjudged their own speed). Better signals:

- **Before and after on comparable tasks**: time to first PR, cycle time, review rounds.
- **Quality**: defects escaped, rollback rate, incident rate (DORA's stability metrics: change failure rate and recovery time).
- **Throughput with guardrails**: deployment frequency and lead time alongside quality, never alone.
- **Review load**: if PR volume rises, reviewers become the bottleneck.
- **Qualitative**: where did the AI help, where did it cost you a debugging detour?
- **Learning**: are you still able to do the task without it?

Run small experiments: same type of task, alternating with and without AI for two weeks, tracked in a spreadsheet. Beware **Goodhart's law**: counting lines of code or accepted suggestions rewards the wrong behaviour.

### Staying employable with AI

Employers increasingly expect AI fluency, and the people who can point tools at real problems and vouch for the result stay useful. Concrete steps: use agents on real work weekly, keep a log of what worked, write team guidelines, build one internal tool, and be able to explain your verification process in an interview (see [[ai-productivity/ai-interview-prep]]). Keep fundamentals strong: you cannot review what you cannot understand.

## Example

### Example 1: an agent-ready task spec

```markdown
# Task: add pagination to GET /orders

Goal: clients with 10k+ orders time out; add cursor pagination.
Context: handlers in src/api/orders.ts; ORM models in src/db; see docs/adr/ADR-009 on cursors.
Constraints: keep response shape backwards compatible (default limit 50, `next_cursor`
  field added); no new dependencies; do not edit migrations.
Acceptance:
  1. `npm test -- orders` passes, including new tests for first page, last page, invalid cursor.
  2. Query uses the existing index (paste EXPLAIN output in the PR description).
  3. OpenAPI spec updated.
Process: propose a plan first and wait for my approval; then implement in two commits.
```

### Example 2: a verification checklist for any AI diff

```text
[ ] I can explain every changed file in one sentence
[ ] Tests fail before the change and pass after (show both runs)
[ ] No unrelated edits, deleted tests, or loosened assertions
[ ] New dependencies exist, are maintained, and have an acceptable licence
[ ] Error paths handled; no swallowed exceptions
[ ] Inputs validated; no secrets or personal data in logs or prompts
[ ] Ran the feature manually, including one edge case
[ ] Performance sanity check on realistic data size
```

### Example 3: a two-week productivity experiment

```text
Design:  alternate comparable tickets (bug fixes under 4 hours estimated).
Group A: with agent; Group B: without. 8 tickets each, assigned by coin flip.
Record:  time to merged PR, review comments, bugs found within 14 days.
Review:  compare medians, not means; read the 3 worst cases for lessons.
Decide:  keep, restrict to task types where it won, or stop. Illustrative method only;
         small samples are noisy, so treat the result as a hint, not proof.
```

## Pitfalls

- **Accepting plausible output.** The fluent tone is not evidence; demand tests and artefacts.
- **Delegating what you cannot verify.** If you cannot judge correctness, learn the area first.
- **Vague prompts and giant tasks.** Specify and decompose; ask for a plan.
- **Skill atrophy.** Overreliance without practising fundamentals erodes your ability to review; deliberately code some things yourself.
- **Leaking data.** Pasting proprietary code, customer data or secrets into unapproved tools can violate policy; use approved tooling and see [[ai-productivity/ai-safety-privacy-users]].
- **Measuring activity instead of outcomes.** Prompts sent and lines generated say nothing about value.
- **Over-trusting agents with write access.** Prompt injection and mistakes can cause damage; use least privilege, sandboxes and approvals.
- **Treating AI skill as a replacement for other skills.** It amplifies judgement and domain knowledge; it does not substitute for them.

> **Note:** Tool names, models and pricing change quickly. Learn the transferable habits (specify, decompose, verify, measure) and check current tool documentation before relying on a specific feature.

## Revision questions

<details>
<summary>How do you decide which tasks to delegate to an AI agent?</summary>

Delegate tasks that have a clear specification, a checkable outcome and low cost of a silent mistake, such as tests, boilerplate, mechanical refactors and exploration. Keep or tightly supervise ambiguous, security-sensitive or hard-to-verify work.

</details>

<details>
<summary>What goes into a good prompt or spec for a coding agent?</summary>

Goal and reason, relevant context and conventions, constraints, verifiable acceptance criteria, examples, and scope with a stopping point. Often ask for a plan first.

</details>

<details>
<summary>How do you verify AI-generated code?</summary>

Run type checks, linters and tests (confirming a new test fails before the fix), read the whole diff, run the feature, check edge cases and dependencies, and ask for evidence behind claims. High-risk changes get a second human reviewer.

</details>

<details>
<summary>The METR study found experienced developers were slower with AI yet felt faster. What does that teach you?</summary>

Subjective impressions are unreliable, and results depend on context such as codebase familiarity and tool version. Measure objectively in your own work, and treat one study as a data point rather than a verdict.

</details>

<details>
<summary>What are the four Ds of AI fluency?</summary>

Delegation (what to hand to AI), Description (communicating clearly), Discernment (evaluating output and process) and Diligence (taking responsibility for ethics, safety and transparency).

</details>

<details>
<summary>Design a safe first internal AI tool for an engineering team.</summary>

Pick a frequent, low-risk task such as triaging bug reports into labels. Make it read-only or require human approval for writes, use least-privilege credentials, log inputs and outputs, build a small eval set from past tickets, and measure accuracy and time saved before expanding scope.

</details>

## Related

- [[durable-skills-map]] for where AI leverage sits among the durable skills
- [[ai-productivity/agentic-coding-workflow]] for day-to-day agent workflows
- [[ai-productivity/reviewing-ai-code]] for review techniques
- [[ai-engineering/ai-fluency]] for the AI Fluency framework in depth
- [[ai-engineering/evals]] for testing AI behaviour
- [[ai-engineering/agent-safety]] for guardrails
- [[problem-framing-product-thinking]] for choosing what is worth delegating
- [[ai-and-the-job-market]] for labour-market context
