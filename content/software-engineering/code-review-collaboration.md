---
title: "Code reviews, docs and collaboration"
summary: "How to write reviewable pull requests, give and receive code review, document decisions with ADRs and design docs or RFCs, estimate work honestly, and understand Scrum, Kanban and XP well enough to work in any team."
parent: null
order: 120
level: beginner
tags: [collaboration, code-review, documentation, agile]
updated: 2026-12-08
sources:
  - https://google.github.io/eng-practices/review/
  - https://adr.github.io/
  - https://www.industrialempathy.com/posts/design-docs-at-google/
  - https://scrumguides.org/scrum-guide.html
  - https://agilemanifesto.org/
  - https://docs.github.com/en/pull-requests
---

## TL;DR

Professional software is a team sport. The habits that make you easy to work with are: small focused pull requests with clear descriptions, kind and specific code review, writing down decisions (ADRs) and larger plans (design docs or RFCs) before building, giving estimates as ranges with stated assumptions, and knowing how Scrum, Kanban and XP organise the work. Interviewers test these in behavioural rounds, and managers promote people who are good at them.

## Core idea

### Why review at all

A **code review** is a teammate reading your change before it merges. It catches bugs and security holes, spreads knowledge of the codebase (so no one is a single point of failure), keeps style and design consistent, and teaches both author and reviewer. Google's public engineering guide states the standard well: a reviewer should approve a change once it **improves the overall code health** of the codebase, even if it is not perfect.

### Writing a good pull request

A **pull request (PR)**, called a **merge request (MR)** on GitLab, proposes merging a branch and hosts the review discussion.

1. **Keep it small.** Aim for a change one person can review in under 30 minutes, often under about 400 changed lines excluding generated files. Review quality drops sharply with size. Split by layer (schema, then API, then UI), by refactor vs behaviour change, or use stacked PRs where each builds on the previous.
2. **One purpose.** Do not mix a refactor, a dependency bump and a feature. Mechanical changes (renames, formatting) go in their own PR so reviewers can skim them.
3. **Explain the why.** A good description answers: what problem, what approach, what alternatives were rejected, how it was tested, what is risky, and what the reviewer should focus on. Link the issue.
4. **Self-review first.** Read your own diff in the review UI; you will find leftover debug code and unclear names.
5. **Show evidence.** Screenshots for UI, benchmark output for performance, passing CI, migration notes.
6. **Draft PRs** (`Draft` state) signal "not ready for formal review, feedback on direction welcome".

A PR template keeps this consistent:

```markdown
## What and why
Adds retry with backoff to the payment webhook handler. Fixes #482 (duplicate charges after timeouts).

## How
- Idempotency key stored in `webhook_events` (unique index)
- Exponential backoff, max 5 attempts

## Testing
- Unit tests for retry schedule
- Manual: replayed 3 sample events in staging

## Risk / rollout
Behind flag `payments_retry`; migration is additive.
```

### Giving a good review

What to look for, roughly in priority order:

| Area | Questions to ask |
| --- | --- |
| **Design** | Does this fit the architecture? Is it in the right layer? Is it over-engineered? |
| **Correctness** | Edge cases, null handling, concurrency, error paths, off-by-one |
| **Security** | Input validation, authz checks, secrets, injection ([[owasp-top-10]]) |
| **Tests** | Do tests fail without the change? Do they test behaviour, not implementation? |
| **Readability** | Names, function size, comments explain why not what |
| **Performance** | N+1 queries, unbounded loops or memory, missing indexes (only where it matters) |
| **Style** | Leave to linters and formatters; do not argue about tabs |

Etiquette that makes reviews productive:

- Review the **code, not the person**. Prefer questions and "we" language: "What happens if this list is empty?" instead of "You forgot the empty case".
- Be **specific and actionable**; explain the reason behind a request.
- Label severity. Common prefixes from the Conventional Comments idea: `nit:` (optional polish), `question:`, `suggestion:`, `issue:` (must fix), `praise:`. Use GitHub's suggestion blocks to propose exact edits.
- Respond within about one working day; slow reviews are a top cause of slow teams.
- Approve with minor nits rather than blocking; block only for correctness, security, or real design problems.
- If a thread passes two rounds of disagreement, talk synchronously (call or chat) and summarise the outcome in the PR.

As an **author**: assume good intent, do not take comments personally, answer every thread (fix, or explain why not), and thank the reviewer. Do not force-push in the middle of a review in a way that hides what changed since the last round (or use "compare" tools).

```mermaid
flowchart LR
  A["Author: small PR + description"] --> CI["CI: lint, tests, security scan"]
  CI --> R["Reviewer: design, correctness, tests"]
  R -->|"changes requested"| A
  R -->|approved| M["Merge (squash or rebase)"]
  M --> D["Deploy + monitor"]
```

Automation takes the boring parts: formatters (Prettier, Black, gofmt), linters, type checkers, dependency and secret scanning, and **CODEOWNERS** files that auto-request the right reviewers. AI review assistants can add a first pass, but a human still owns the approval; see [[ai-productivity/reviewing-ai-code]].

### Documenting decisions: ADRs

An **Architecture Decision Record (ADR)** is a short, dated document capturing one significant decision. Stored in the repo (for example `docs/adr/0007-use-postgres-for-orders.md`), it answers "why on earth did we do it this way?" months later. Michael Nygard's classic template:

```markdown
# 7. Use PostgreSQL for the orders service
Date: 2026-12-08
Status: Accepted   (Proposed | Accepted | Deprecated | Superseded by ADR-12)

## Context
We need transactions across orders and payments; team knows SQL; expected load is 200 writes/s.

## Decision
We will use PostgreSQL 17 managed by the cloud provider.

## Consequences
+ Strong consistency and mature tooling
- Horizontal write scaling needs partitioning later
- Team must own schema migrations
```

Key habits: ADRs are **immutable once accepted**; to change course you write a new ADR that supersedes the old one. Keep each to one page. Record alternatives considered.

### Design docs and RFCs

For larger work, write a **design doc** (Google's term) or **RFC (Request for Comments)** before coding. The goal is cheap feedback: finding a flawed idea in a document costs hours, finding it in production costs weeks.

Typical sections:

| Section | Content |
| --- | --- |
| Context and goals | Problem, who it affects, success metrics |
| Non-goals | What this deliberately does not do (prevents scope creep) |
| Proposed design | Architecture diagram, data model, APIs, key flows |
| Alternatives considered | Why they lost; this is where reviewers learn most |
| Risks and open questions | Security, privacy, migration, failure modes |
| Rollout and testing | Feature flags, phases, rollback, monitoring |

Design docs are worthwhile when the change is hard to reverse, touches several teams, or takes more than a week or two. They are not for trivial changes. Variants you will meet: a one-pager (lightweight proposal), a **spike** (time-boxed experiment to learn), a **PRD** (product requirements document, owned by product), a **runbook** (operational how-to for on-call), a **postmortem** (blameless incident review, see [[devops/sre-incidents]]), and a **README** (how to run and contribute). Good READMEs say what the project is, how to run it in under five minutes, how to test, and how to contribute.

### Estimation

An **estimate** is a prediction, not a promise. Software estimates are hard because requirements change and unknowns hide. Practical techniques:

- **Break down** work into tasks of at most one to three days; estimates for small items are more accurate and errors average out.
- Give **ranges** ("5 to 8 days, most likely 6") and state assumptions and risks instead of a single number.
- **Three-point estimate** (PERT): expected = (optimistic + 4 x most likely + pessimistic) / 6. For 3, 6, 15 days: (3 + 24 + 15) / 6 = 7 days.
- **Story points** are a relative size (effort, complexity, uncertainty), not hours, usually on a Fibonacci-like scale (1, 2, 3, 5, 8, 13). **Planning poker** has the team reveal estimates simultaneously to avoid anchoring, then discuss outliers. **Velocity** is the average points completed per sprint, used for forecasting.
- **T-shirt sizes** (S, M, L, XL) for early roadmap sizing; **no-estimates** and **cycle-time forecasting** (using historical delivery data) for mature Kanban teams.
- Add buffer for review, testing, deployment and meetings; the **planning fallacy** says people systematically underestimate.
- Re-estimate when you learn something, and communicate early if a date is slipping.

### Agile basics

**Agile** is a family of approaches built on the 2001 Agile Manifesto values: individuals and interactions, working software, customer collaboration, and responding to change (over processes, documentation, contracts and plans respectively). Delivery happens in small increments with fast feedback, instead of one big **waterfall** release (requirements, design, build, test, deploy in sequence).

| Framework | Core mechanism | Roles and artefacts | Good for |
| --- | --- | --- | --- |
| **Scrum** | Fixed-length **sprints** (1 to 4 weeks) with a sprint goal | Product Owner, Scrum Master, Developers; product backlog, sprint backlog, increment. Events: sprint planning, daily scrum (15 min), sprint review, retrospective | Product teams wanting a regular cadence |
| **Kanban** | Visualise work on a board, limit **work in progress (WIP)**, optimise flow | No required roles; columns, WIP limits, cycle time and throughput metrics | Support, ops, continuous flow, unpredictable inflow |
| **Extreme Programming (XP)** | Engineering practices | Pair programming, TDD, continuous integration, small releases, refactoring, collective ownership | Quality-focused teams; its practices are used inside Scrum teams too |
| **Scrumban** | Scrum events plus Kanban flow and WIP limits | Hybrid | Teams outgrowing strict sprints |
| **SAFe, LeSS** | Scaling frameworks | Many roles and ceremonies | Large organisations coordinating many teams |
| **Shape Up** | 6-week cycles with fixed time, variable scope, then a cooldown | Pitches, betting table | Product teams avoiding backlog sprawl |

Key vocabulary: a **user story** ("As a shopper, I want to save my cart so that I can finish later") with **acceptance criteria**; **backlog grooming/refinement**; **definition of done** (shared checklist: code reviewed, tests passing, deployed behind a flag, docs updated); **retrospective** (what went well, what to change); **technical debt** (shortcuts that make future work slower, to be tracked and repaid deliberately).

## Explained simply

Imagine writing an essay in a team. You would not hand someone 80 pages and say "check this". You send a chapter at a time (small PRs), say what each chapter is for (description), and your editor leaves comments like "this paragraph is unclear because..." instead of "this is bad" (kind review). Before writing the whole book you share an outline (design doc) so people can object cheaply, and you keep a log of why you chose the structure you did (ADRs) so the next author is not baffled. Estimating is predicting how long a chapter takes: you say "two to three days if the research is easy, five if not" because you know surprises happen.

## Example

### 1. A review thread

```text
src/billing/refund.ts, line 42

reviewer:  issue: if `order.payments` is empty, `payments[0].id` throws. Can we handle that?
           suggestion: return early with a RefundError("no payment to refund").
author:    Good catch, fixed in 3f2a1c9 and added a test for the empty case.
reviewer:  nit: rename `p` to `payment`. Not blocking. Approving, thanks!
```

Notice the labels (`issue`, `suggestion`, `nit`), the specific location, the reason, and a clear outcome.

### 2. Splitting a large change into reviewable PRs

Feature: "export invoices as PDF" (about 1,800 lines if done at once).

1. PR 1: refactor invoice formatting into `InvoiceRenderer` (no behaviour change, 150 lines, tests unchanged and passing).
2. PR 2: add `pdf_exports` table and migration (60 lines).
3. PR 3: PDF generation service with unit tests behind a feature flag (350 lines).
4. PR 4: API endpoint and permissions check (120 lines).
5. PR 5: UI button, enabled for internal users first (200 lines).

Each PR is independently deployable and revertible.

### 3. A worked estimate

Task: add Google login. Breakdown with (optimistic / likely / pessimistic) days:

| Task | O | L | P | PERT = (O + 4L + P) / 6 |
| --- | --- | --- | --- | --- |
| OAuth callback + token exchange | 1 | 2 | 4 | 2.2 |
| Link to existing accounts | 1 | 3 | 6 | 3.2 |
| UI + error states | 1 | 2 | 3 | 2.0 |
| Tests + security review | 1 | 2 | 4 | 2.2 |
| **Total** | | | | **9.6, quote "8 to 12 working days"** |

State assumptions: provider app already registered; no SSO for enterprise tenants; review turnaround under one day.

## Pitfalls

- **Giant PRs.** Reviewers skim and approve ("LGTM"), so bugs slip through. Split the work; if you cannot, offer a walkthrough call and a reading order.
- **Reviewing only style.** Machines can enforce style. Spend your attention on design, correctness, security and tests.
- **Harsh or vague comments.** "This is wrong" teaches nothing and damages trust. Explain the problem and suggest a path.
- **Rubber-stamp reviews and review ping-pong.** Both waste time. Agree on what blocks and what is a nit; resolve disputes by talking.
- **Writing a design doc after the code.** Then it is documentation of a fait accompli, not a decision tool. Write it while changing course is still cheap.
- **Editing old ADRs.** Supersede them instead, so the historical reasoning stays honest.
- **Single-number estimates treated as commitments.** Share ranges and confidence; renegotiate scope rather than quietly working nights.
- **Cargo-cult agile.** Holding the ceremonies without short feedback loops, empowered teams or a prioritised backlog is "agile in name only". Velocity is a planning aid, never a performance score.

> **Note:** In interviews, collaboration questions ("tell me about a disagreement in code review") expect a concrete story with your actions and outcome. Prepare two from your own PRs or open-source work; see [[behavioral-interviews]].

## Revision questions

<details>
<summary>What makes a good pull request?</summary>

It is small and has a single purpose, has a description covering the why, approach, testing and risks, passes CI, has been self-reviewed, and includes evidence (screenshots, tests). Large work is split into independently mergeable PRs, with refactors separated from behaviour changes.

</details>

<details>
<summary>What should you look for when reviewing code, and what should you leave to tools?</summary>

Look at design fit, correctness and edge cases, security, test quality, readability and meaningful performance issues. Leave formatting, import order and simple lint rules to automated formatters and linters so human attention goes to judgment calls.

</details>

<details>
<summary>What is an ADR and why are accepted ADRs not edited?</summary>

An Architecture Decision Record documents one significant decision with its context, the decision and its consequences. Once accepted it is a historical record of what was known at the time; if the decision changes, you write a new ADR that supersedes the old one, preserving the reasoning trail.

</details>

<details>
<summary>When would you write a design doc or RFC, and what sections matter most?</summary>

For changes that are costly to reverse, cross team boundaries or take more than a week or two. The most valuable sections are goals and non-goals, the proposed design, alternatives considered, and risks and rollout, because they expose disagreements and gaps before code exists.

</details>

<details>
<summary>How do you give a software estimate you can defend?</summary>

Break the work into small tasks, estimate each as a range or three-point estimate, add time for review, testing and deployment, list assumptions and risks, and present a range with a confidence level. Revisit the estimate as unknowns resolve and communicate early when it slips.

</details>

<details>
<summary>Compare Scrum and Kanban.</summary>

Scrum works in fixed-length sprints with defined roles and events and commits to a sprint goal; it fits planned product work. Kanban is continuous flow on a board with explicit WIP limits and no fixed iterations or roles; it fits work with unpredictable inflow such as support or operations. Many teams blend them.

</details>

## Related

- [[git-advanced]] for cleaning up commits and branches before review
- [[behavioral-interviews]] for turning collaboration experience into interview stories
- [[clean-code-refactoring]] for the readability standards reviewers apply
- [[testing-strategy]] for judging whether a PR's tests are adequate
- [[owasp-top-10]] for the security checks to apply in review
- [[devops/ci-cd-pipelines]] for the automation that runs before a human reviews
- [[ai-productivity/reviewing-ai-code]] for reviewing AI-generated changes
- [[software-architecture]] for the decisions ADRs and design docs record
