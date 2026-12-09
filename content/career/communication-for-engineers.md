---
title: "Communication for engineers"
summary: "Writing (docs, RFCs, status updates, commit and PR text), speaking (demos, presentations), listening, async habits and explaining to non-engineers. Why clear communication compounds as AI handles more typing."
parent: durable-skills-map
order: 40
level: beginner
tags: [career, communication, writing, soft-skills]
updated: 2026-12-08
sources:
  - https://developers.google.com/tech-writing
  - https://www.writethedocs.org/guide/
  - https://diataxis.fr/
  - https://www.conventionalcommits.org/
  - https://about.gitlab.com/handbook/company/culture/all-remote/asynchronous/
---

## TL;DR

Communication is how your work becomes other people's decisions. It has four modes: **writing**, **speaking**, **listening** and **async coordination**, plus the special case of **explaining to non-engineers**. Prompts, specs and reviews are also writing, so writing well directly improves how well you direct AI tools.

## Core idea

### Why it matters more, not less

Most engineering delay comes from misunderstanding: unclear requirements, unstated assumptions, decisions nobody recorded. AI does not remove that; it speeds up building whatever the words describe. A vague ticket now produces the wrong feature faster. Promotions and hiring decisions at most companies also lean on communication: design docs, interview explanations, stakeholder trust. Many engineering ladders list written and verbal communication explicitly as a level criterion. Check your own company's ladder.

### The five modes

```mermaid
flowchart TD
  C["Communication"] --> W["Writing"]
  C --> S["Speaking"]
  C --> L["Listening"]
  C --> A["Async coordination"]
  C --> N["Explaining to non-engineers"]
  W --> W1["Docs, RFCs, PRs, updates"]
  S --> S1["Demos, talks, meetings"]
```

### 1. Writing

Writing scales: one clear document answers the same question a hundred times and is searchable later. Types:

| Type | Purpose | Reader | Key traits |
| --- | --- | --- | --- |
| **README / how-to docs** | Get someone started or solve a task. | New developer | Task-oriented, copy-paste commands, tested. |
| **Reference docs** | Look up facts (API, config). | Experienced user | Complete, accurate, generated where possible. |
| **Design doc / RFC** | Propose a change and collect feedback (Request for Comments). | Peers, approvers | Problem, options, trade-offs, decision, open questions. |
| **ADR** | Record one decision. | Future maintainers | Short, immutable; see [[systems-thinking-judgement]]. |
| **Status update** | Keep stakeholders informed. | Managers, partners | Progress, risks, asks, next steps; brief. |
| **PR description and commit messages** | Explain why a change exists. | Reviewers, future you | What, why, how tested, risks; see below. |
| **Bug report** | Let someone else reproduce a problem. | Maintainer | Steps, expected, actual, environment. |
| **Postmortem** | Learn from failure. | Whole org | Blameless; see [[production-ownership]]. |
| **Prompts and specs for AI** | Direct an agent. | A model | Context, constraints, acceptance criteria; see [[ai-leverage-skill]]. |

The **Diataxis** model splits documentation into four kinds so you do not mix them: tutorials (learning), how-to guides (tasks), reference (facts), explanation (understanding).

Principles for clear writing:

- **Lead with the point** (the "bottom line up front"): the decision, the ask, the conclusion, then the detail.
- **Know the reader** and what they must do after reading.
- **One idea per paragraph**, short sentences, concrete nouns, define acronyms.
- **Use structure**: headings, lists, tables, a diagram for flows.
- **Show examples and numbers** instead of adjectives ("p95 fell from 800 ms to 300 ms" not "much faster").
- **Edit**: cut a third; read aloud; ask someone to summarise it back.
- **Use AI as an editor, not a ghostwriter.** Ask it to find ambiguity or shorten; keep your voice and check facts.

Commit messages: a common convention is **Conventional Commits** (`feat:`, `fix:`, `docs:`) with an imperative subject under about 72 characters and a body explaining why.

### 2. Speaking

- **Demos**: show the user's problem, then the change, then the result. Rehearse the happy path, prepare for failure with a recorded fallback, keep it under 5 minutes.
- **Presentations and tech talks**: one message, three supporting points, an example; slides are prompts for you, not a script. Start with why the audience should care.
- **Meetings**: send an agenda and desired outcome beforehand; take notes; end with owners and dates. If there is no decision or exchange needed, use writing.
- **Stand-ups and updates**: what changed, what is blocked, what you need. Under a minute.
- **Interviews**: think aloud, state assumptions, summarise before coding. See [[software-engineering/behavioral-interviews]].
- **Disagreeing in the room**: use "I see it differently because..." with evidence; separate people from positions; commit once decided ("disagree and commit").

### 3. Listening

Listening is an active skill:

- **Clarify**: "Do you mean X or Y?" before proposing a fix.
- **Paraphrase**: "So the deadline is driven by the audit, not the launch?"
- **Ask open questions**: "What happens today when this fails?"
- **Notice what is not said**: silence in review, a new joiner not speaking.
- **Receive feedback** without defending immediately: note it, thank, think, then respond.

In code review, assume good intent, ask questions rather than issuing verdicts ("What happens if this is null?"), and label comments (blocking, nit, question). See [[software-engineering/code-review-collaboration]].

### 4. Async communication

**Asynchronous** communication does not require everyone present at the same time (documents, recorded videos, issue threads, chat). It is essential for remote and cross-timezone teams.

Habits:

- Write messages that stand alone: context, ask, deadline, what happens if no reply. Avoid "hi" alone.
- Put decisions in a durable place (doc or issue), not only in chat.
- Default to public channels; DMs hide knowledge.
- State response expectations ("no rush, by Thursday" vs "blocking prod").
- Record short screen videos for complex explanations.
- Summarise long threads with the conclusion at top.
- Respect time zones: batch questions, document the handoff.

Choosing the medium:

| Situation | Best medium |
| --- | --- |
| Urgent production issue | Call or incident channel |
| Complex disagreement | Short call, then written summary |
| Decision with many stakeholders | Document with comments |
| Quick factual question | Chat message |
| Teaching a procedure | Written how-to or recorded demo |

### 5. Explaining to non-engineers

Non-engineers (product, sales, legal, executives, customers) care about impact, risk, cost and time, not mechanism.

- Start with the **impact**: "Checkout may be down for 20 minutes tonight."
- Use **analogies** carefully, and say where they break.
- Avoid jargon or define it once.
- Give a **range and confidence** for estimates, and name what could change them.
- State **options with trade-offs** and your recommendation.
- Distinguish **facts, assumptions, and guesses**.
- Check understanding: "What questions do you have?" is weaker than "What would you tell your team?"

## Explained simply

Think of communication like a delivery service. The code is the package, but if the address is vague, the delivery fails no matter how good the package. Writing is a letter that can be read anywhere, any time. Speaking is a phone call: fast but gone. Listening is reading the address correctly. Async is the postal system that works across time zones. Explaining to non-engineers is writing the address in the recipient's language.

## Example

### Example 1: a status update

```text
Subject: Payments migration, week 3 of 6 (Amber)

Bottom line: on track for Jan 15 if vendor sandbox access arrives by Dec 12.
Done: card tokenisation moved; 94% of test cases passing.
Risks: vendor rate limits not documented (we asked on Dec 4; no reply).
Ask: can Priya escalate with the vendor account manager by Friday?
Next week: refund flow, load test at 2x peak.
```

### Example 2: a pull request description

```markdown
## What
Cap retry attempts for the payment client at 2, with exponential backoff and jitter.

## Why
Incident 2026-12-05: 5 immediate retries amplified a provider brownout (see postmortem PM-31).

## How tested
Unit tests for backoff timings; integration test with a fault-injecting stub;
manually verified idempotency keys are reused across retries.

## Risks
Slightly higher user-visible failure rate during short blips; monitor `payment_failed_total`.
```

### Example 3: explaining an outage to a non-technical executive

```text
"Between 14:00 and 14:15 about one in eight customers could not complete a purchase.
A software change introduced a bug affecting orders with discount codes. We reversed the
change and everything is normal. Estimated revenue impact is under 20k USD (illustrative).
To prevent a repeat we are adding discount-code orders to our pre-release checks by
next Friday. I'll send the full review on Monday."
```

## Pitfalls

- **Burying the lede.** Put the conclusion or ask first, not after five paragraphs of history.
- **Assuming shared context.** Spell out acronyms and background; your reader missed the meeting.
- **Over-long messages and under-structured docs.** Use headings and lists; cut ruthlessly.
- **Decisions only in chat or calls.** Record them in a findable place with the date and rationale.
- **Letting AI write everything.** Generic, padded text erodes trust; edit hard, verify facts, and keep specific details only you know.
- **Feedback as personal attack.** Critique the work, with evidence, and offer a path forward.
- **Silent disagreement.** Quiet doubt resurfaces as resentment or a failed launch; voice it early and kindly.
- **Hiding bad news.** Early, plain warnings are valued; late surprises are not.

> **Note:** Communication improves with deliberate practice and feedback. Pick one artefact per week (a design doc, a demo, a short post), ask a trusted colleague for one critique, and revise.

## Revision questions

<details>
<summary>How do you structure a status update for a busy manager?</summary>

Lead with overall status and the bottom line, then progress, risks with mitigation, specific asks with owners and dates, and next steps. Keep it brief and use numbers and dates rather than adjectives.

</details>

<details>
<summary>What belongs in a good design doc or RFC?</summary>

Problem and context, goals and non-goals, options with trade-offs, recommendation, risks, rollout and migration plan, open questions and who decides by when. It invites feedback before code is written.

</details>

<details>
<summary>Name the four kinds of documentation in the Diataxis framework.</summary>

Tutorials (learning-oriented), how-to guides (task-oriented), reference (information-oriented) and explanation (understanding-oriented). Keeping them separate makes each easier to write and use.

</details>

<details>
<summary>When should you use a meeting instead of a written discussion?</summary>

When there is urgency, emotional or sensitive disagreement, or rapid back-and-forth needed to converge. Follow up with a written summary of decisions and owners so the outcome is durable.

</details>

<details>
<summary>How would you explain a database outage to a non-technical stakeholder?</summary>

State the customer impact and duration first, the current status, what is being done and when the next update comes, then a one-sentence plain-language cause with a limited analogy if useful. Avoid blame and jargon, and give a confidence-qualified estimate.

</details>

<details>
<summary>How do you give code review feedback effectively?</summary>

Be specific, kind and evidence-based. Ask questions, explain the why, label severity (blocking, suggestion, nit), praise good work, and keep the focus on the code. For large disagreements move to a call and then summarise in writing.

</details>

## Related

- [[durable-skills-map]] for the whole skill map
- [[problem-framing-product-thinking]] for the one-pager and stakeholder asks
- [[leadership-influence]] for influencing without authority
- [[ai-leverage-skill]] for writing specs for agents
- [[software-engineering/code-review-collaboration]] for review etiquette
- [[ai-productivity/ai-writing-communication]] for AI-assisted writing workflows
- [[personal-brand-open-source]] for public writing
