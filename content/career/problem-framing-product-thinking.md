---
title: "Problem framing and product thinking"
summary: "Finding the real problem before building: asking why, identifying users, choosing metrics, weighing trade-offs, saying no well, and writing a one-page proposal. The skill that decides what code is worth generating."
parent: durable-skills-map
order: 10
level: intermediate
tags: [career, product, framing, writing]
updated: 2026-12-09
sources:
  - https://www.productplan.com/glossary/jobs-to-be-done-framework/
  - https://martinfowler.com/articles/lean-inception/
  - https://www.intercom.com/blog/rice-simple-prioritization-for-product-managers/
  - https://basecamp.com/shapeup
---

## TL;DR

**Problem framing** is deciding what problem is worth solving, for whom, and how you will know it is solved, before choosing a solution. When code generation is cheap, building the wrong thing becomes cheaper too, so the engineer who can sharpen a vague request into a testable problem, push back with evidence, and write it down in one page becomes more valuable, not less.

## Explained simply

### The problem, before any jargon

Someone asks you for something: "Add an export to CSV button." You can build exactly that. But often the request is a solution someone guessed, not the real problem. Maybe the real situation is "finance cannot reconcile payouts without opening three dashboards". If you build the button as asked, the real pain remains, and now you also have a button to maintain.

A **requirement** is a request someone wrote down. A **problem** is the outcome they actually want. They often differ. **Problem framing** is the work of closing that gap before you build: deciding what problem is worth solving, for whom, and how you will know it is solved.

This matters more as AI coding tools get better. A tool can produce a plausible feature from a short prompt in minutes, so the scarce input is a correct, specific description of what to build. Also, wasted work scales with speed: if a team ships ten features a week instead of two, shipping ten unwanted ones just piles up maintenance and confusing screens faster. This is an argument about relative value, not a guarantee about any job. See [[ai-leverage-skill]].

### The picture to keep in your head

A friend says, "I need a bigger hammer."

- You could buy the biggest hammer in the shop. That is building the request.
- Or you could ask, "What are you trying to do?" and learn they want to hang a picture. A nail and a small hammer, or adhesive strips, work better. That is **framing**.
- You also agree how you will tell the picture is hung straight. That is a **success metric**.

An AI agent is a very fast pair of hands that will happily buy the biggest hammer. Your value is knowing which job is being done. The analogy breaks in that a friend answers one question, while at work you often have several users and several opinions, so you must gather evidence rather than rely on one answer.

### Step by step: from "make the API faster" to a plan

A product manager writes: "Make the API faster." Walk it through the **five whys**, which means asking "why" repeatedly (usually three to five times) to move from symptom to cause.

1. Why faster? Mobile app screens feel slow.
2. Why do they feel slow? The home screen makes 9 calls one after another.
3. Why 9? Each widget fetches its own data.
4. Why does it matter now? A new market has slower mobile networks, where each round trip costs more.
5. So the real problem: a mobile home screen over slow networks needs fewer round trips. A faster database might not help at all. One combined endpoint might.

Now continue to a decision.

6. **Identify the users.** The primary user is the person opening the app daily. The sponsor is the product manager. What do users do today instead (the **workaround**, which is your real competitor)? Maybe they just wait. What happens if you do nothing? Churn in the new market.
7. **Pick a metric with a baseline and target.** An **outcome metric** is what the business cares about, for example the home screen loading time on slow networks. Say today it is 6 seconds (the **baseline**) and the target is 2 seconds by the end of the quarter. Add a **guardrail**, a measure that must not get worse, such as error rate.
8. **List options, including doing nothing.** (a) One combined endpoint for the home screen. (b) Cache each widget separately. (c) Do nothing and accept slower loads. Write one line on cost and risk for each.
9. **Score them roughly.** One common formula is **RICE**: Reach x Impact x Confidence / Effort. For option (a), say reach is 2,000 users per quarter, impact 2 on a 0.25 to 3 scale, confidence 80%, effort 4 person-weeks. The score is 2000 x 2 x 0.8 / 4 = 800. Score the others the same way. Treat the scores as conversation starters, because their value is making assumptions visible so others can challenge them.
10. **Write the one-pager and ask for the decision.** Details below.

### The one-pager

A **one-pager** is a short proposal that makes you think before building and lets others reply cheaply. It has: the problem and who has it (with evidence), goals and non-goals, the success metric (baseline, target, guardrails), options considered with trade-offs, a recommendation with a rough plan, risks and open questions, and the decision you need and by when. Longer designs belong in an RFC. See [[communication-for-engineers]] and [[systems-thinking-judgement]].

### Metrics: a few kinds worth telling apart

- **Output metric:** what you shipped (endpoints delivered). Easy to measure, weak signal.
- **Outcome metric:** the result users or the business care about (tickets about reconciliation per week).
- **Leading indicator:** moves early and predicts the outcome (share of finance users who open the new report).
- **Lagging indicator:** moves late and confirms it (quarterly churn).
- **Guardrail:** must not get worse while you improve the outcome (latency, error rate, cost).

Beware **Goodhart's law**: when a measure becomes a target, it stops being a good measure. Counting tickets closed encourages closing tickets too early.

### Saying no, and not yet

Capacity is finite, so some requests must wait. Good forms of no: "No, because" (with data), "Not now" (here is what would move it up), "Yes, if" (if we drop X or add two weeks), "A smaller yes" (the read-only version this sprint) and "Redirect" (another team owns this). Bring evidence and an alternative, and keep a visible list of what you chose not to do.

### How you will use this

- When a request sounds like a solution ("add a cache", "add a button"), ask why until you reach an outcome.
- Before building, write the problem in two sentences: who, what pain, how often, what it costs today.
- Always record a baseline. Without one you cannot say whether you succeeded.
- Include "do nothing" in the options. It sometimes wins.
- Run a pre-mortem on large work: imagine it failed in six months and list why.
- Use RICE or an impact-effort grid to make assumptions explicit, never as a final answer.

## Core idea

### Why this skill rises in value

A **requirement** is a request someone wrote down. A **problem** is the outcome they actually want. They often differ. "Add an export to CSV button" may really mean "finance cannot reconcile payouts without opening three dashboards". If you build the button exactly as asked, an AI agent can do it in minutes, and the real pain remains.

Two forces make framing matter more as of December 2026:

1. **Implementation cost is falling.** Agentic coding tools can produce a plausible feature from a short prompt. The scarce input is a correct, specific description of what to build. See [[ai-leverage-skill]].
2. **Wasted work scales with speed.** If a team can ship ten features a week instead of two, shipping ten unwanted features is a faster way to accumulate maintenance, bugs and confusing UI.

This is an argument about relative value, not a guarantee about any job. Employers still hire for many things; framing is one durable lever you control.

### The framing loop

```mermaid
flowchart LR
  A["Request or symptom"] --> B["Ask why until the outcome is clear"]
  B --> C["Identify users and context"]
  C --> D["Define success metric and guardrails"]
  D --> E["List options incl. do nothing"]
  E --> F["Choose and write one-pager"]
  F --> G["Build small, measure"]
  G --> B
```

### Step 1: find the real problem

Useful techniques, each with a purpose:

| Technique | What it is | Use it when |
| --- | --- | --- |
| **Five whys** | Ask "why" repeatedly (usually 3-5 times) to move from symptom to cause. | A request is phrased as a solution ("add a cache"). |
| **Jobs to be done (JTBD)** | Describe the user's goal as "When I am in situation X, I want to do Y, so I can get outcome Z". | You need to separate the user's goal from a feature idea. |
| **Problem statement** | One or two sentences: who, what pain, how often, what it costs today. | Before any design discussion. |
| **Observation** | Watch a user do the task, read support tickets, read logs, look at the data. | Opinions conflict. Real behaviour settles it. |
| **Pre-mortem** | Imagine the project failed in six months and list why. | Before committing, to expose hidden assumptions. |

Five whys example for "make the API faster":

1. Why faster? Mobile app screens feel slow.
2. Why do they feel slow? The home screen makes 9 sequential calls.
3. Why 9? Each widget fetches its own data.
4. Why does that matter more now? A new market has high-latency networks.
5. So the real problem: a mobile home screen over slow networks needs fewer round trips. The fix might be one aggregated endpoint, not a faster database.

### Step 2: users and context

A **user** is whoever gets value or pain from the change. Distinguish:

- **Primary user**: uses it daily (the support agent).
- **Buyer or sponsor**: pays or approves (the support manager).
- **Indirect user**: affected by output (the customer who gets the reply).
- **Operator**: runs it (you, on-call).

Ask: how many, how often, what do they do today instead (the **workaround**, which is your real competitor), and what happens if you do nothing.

### Step 3: metrics and guardrails

A **metric** is a measurable signal of the outcome. Types worth distinguishing:

| Kind | Meaning | Example |
| --- | --- | --- |
| **Outcome metric** | The result the user or business cares about. | Support tickets about reconciliation per week. |
| **Output metric** | What you shipped. Easy to measure, weak signal. | Number of endpoints delivered. |
| **Leading indicator** | Moves early, predicts outcome. | Share of finance users who open the new report. |
| **Lagging indicator** | Moves late, confirms outcome. | Quarterly churn. |
| **Guardrail metric** | Must not get worse while you optimise. | p95 latency, error rate, cost per request. |

Rule of thumb: pick one outcome metric, one or two guardrails, and a **baseline** (today's value) and **target** (a number and a date). Without a baseline you cannot say whether you succeeded. Beware **Goodhart's law**: when a measure becomes a target, it stops being a good measure (counting tickets closed encourages closing tickets early).

### Step 4: trade-offs and prioritisation

Every option costs something. Common frameworks:

- **RICE**: Reach x Impact x Confidence / Effort. A rough score to compare items. Illustration: reach 2,000 users per quarter, impact 2 (on a 0.25-3 scale), confidence 80%, effort 4 person-weeks gives 2000 x 2 x 0.8 / 4 = 800.
- **ICE**: Impact, Confidence, Ease, each 1-10.
- **MoSCoW**: Must, Should, Could, Won't (this time). Good for scoping a release.
- **Cost of delay**: how much value is lost per week of waiting. Helps order work that has deadlines.
- **Impact/effort grid**: plot items; do high-impact low-effort first, question high-effort low-impact.

Scores are conversation starters, not truth. The value is in making assumptions explicit so people can challenge them.

### Step 5: saying no (and not yet)

Saying no is part of the job because capacity is finite. Good forms:

- **No, because**: "This conflicts with the reliability goal; here is the data."
- **Not now**: "It is #6 on the list; here is what would move it up."
- **Yes, if**: "Yes, if we drop X or add two weeks."
- **A smaller yes**: "We can ship the read-only version this sprint."
- **Redirect**: "Support tooling owns this; here is the contact."

Bring evidence and an alternative; do not just refuse. Keep a visible list of what you did not do so decisions are inspectable.

### Step 6: the one-pager

A **one-pager** is a short proposal that makes you think before building and lets others reply cheaply. Sections:

1. Problem and who has it (with evidence).
2. Goal and non-goals.
3. Success metric, baseline, target, guardrails.
4. Options considered (including do nothing) with trade-offs.
5. Recommendation and rough plan or milestones.
6. Risks and open questions.
7. Decision needed and by when.

Longer designs belong in an RFC; see [[systems-thinking-judgement]] for decision records, and [[communication-for-engineers]] for writing style.

## Example

### Example 1: from request to framed problem

Request from a product manager: "Add a dark mode toggle."

```text
Why? Users complain about the app at night.
Who? Mostly ops staff on night shift (about 15% of daily users, per analytics).
Today's workaround? They lower screen brightness or use an OS-level filter.
Outcome? Fewer eye-strain complaints; more night-shift sessions completed.
Metric: night-shift task completion rate (baseline 82%, target 88% in 8 weeks)
Guardrail: support tickets about display bugs do not rise.
Options: (a) full dark theme, (b) reduced-brightness theme for night shift only,
         (c) respect the OS dark preference with no toggle, (d) do nothing.
Pick: (c) first. About 2 days of work, covers most users, measure, then decide on (a).
```

The numbers are illustrative. The point is the shape: users, workaround, metric, options.

### Example 2: a one-pager template

```markdown
# Aggregate home-screen endpoint (one-pager)

Author: <you>  Reviewers: <names>  Decision by: 2026-12-20

## Problem
Mobile home screen makes 9 sequential API calls. On 3G, p75 load time is 6.1 s
(from RUM dashboard, last 30 days). 22% of sessions in market X abandon before render.

## Goals / Non-goals
Goal: p75 home load under 3 s on 3G. Non-goal: redesign the home screen.

## Metric
Outcome: p75 load time. Guardrail: error rate stays under 0.5%; backend cost per
session within +10%. Baseline 6.1 s, target 3 s in 6 weeks.

## Options
A. One aggregated endpoint (BFF). Pros: fewer round trips. Cons: new service to own.
B. HTTP/2 multiplexing and parallel calls. Pros: cheap. Cons: may not fix latency.
C. Do nothing. Cost: continued abandonment in market X.

## Recommendation
A, behind a feature flag, 10% rollout, compare against control.

## Risks / open questions
Cache invalidation per widget? Who owns the new endpoint on-call?
```

### Example 3: a "smaller yes" script

```text
Stakeholder: "Can we add real-time collaboration to the editor this quarter?"
You: "I want to get this right. Two questions: what decision does it unlock, and how
many customers have asked? [listens] The full version is roughly 3 months of work
with new infrastructure to run. A smaller version, showing who else is viewing a
document, is about 2 weeks and tests whether people want collaboration. If
engagement is strong we invest further. Can we start there?"
```

## Pitfalls

- **Solution-first requests accepted as requirements.** Always ask for the underlying goal before estimating.
- **No baseline.** You cannot prove improvement without a starting number; capture it before you build.
- **Vanity metrics.** Page views or lines shipped feel good and mean little; prefer an outcome tied to a decision.
- **Metric gaming.** Pair every target with a guardrail and review qualitative feedback too.
- **Ignoring the do-nothing option.** It is always a valid baseline and sometimes the right answer.
- **Analysis paralysis.** Framing should take hours or days, not weeks; stop when the next question would not change the decision.
- **Refusing without an alternative.** "No" with no data or substitute makes you a blocker; offer the smaller yes.
- **Trusting AI-generated user research or market claims unverified.** Models can invent plausible statistics; check against real data.

> **Note:** Product thinking is not the product manager's job taken from them. It is the engineer contributing evidence and feasibility so the team picks better problems. In small companies the engineer often does both roles.

## Revision questions

<details>
<summary>A stakeholder asks you to "add caching" to a slow page. How do you respond?</summary>

Ask what outcome they want and measure the current state. Find where the time goes (network, database, rendering) before choosing caching. Define a target such as p95 under a threshold, and a guardrail such as data freshness. Caching may be right, or an index, fewer round trips or removing a feature may be cheaper.

</details>

<details>
<summary>What is the difference between an outcome metric and an output metric? Give an example of each.</summary>

An output metric counts what you produced (features shipped, tickets closed). An outcome metric measures the change in the user's or business's situation (task completion rate, weekly support contacts). Outcomes show whether the work mattered; outputs only show activity.

</details>

<details>
<summary>How do you decline a request without damaging the relationship?</summary>

Acknowledge the goal, give the constraint with evidence, and offer an alternative: a smaller scope, a later date, or what would need to be dropped. Make the trade-off visible rather than refusing silently, and record the decision.

</details>

<details>
<summary>What belongs in a good one-page proposal?</summary>

Problem with evidence, goals and non-goals, success metric with baseline and target, guardrails, options including do nothing, a recommendation, risks and open questions, and the decision needed with a date.

</details>

<details>
<summary>What is Goodhart's law and how do you defend against it?</summary>

When a measure becomes a target it stops being a good measure, because people optimise the number rather than the goal. Defend with guardrail metrics, a mix of quantitative and qualitative signals, and periodic review of whether the metric still reflects the goal.

</details>

<details>
<summary>Why does framing matter more when AI can write the code?</summary>

Implementation gets cheaper, so the quality of the specification and the choice of what to build become the limiting factors. Building the wrong thing faster still wastes effort and adds maintenance. Clear problems and metrics also make AI output easier to verify.

</details>

## Related

- [[durable-skills-map]] for where this skill sits among the others
- [[systems-thinking-judgement]] for trade-off analysis and decision records
- [[communication-for-engineers]] for writing proposals people read
- [[ai-leverage-skill]] for turning a framed problem into agent-ready specs
- [[business-literacy]] for connecting engineering work to revenue and cost
- [[ai-and-the-job-market]] for the market context
- [[software-engineering/software-architecture]] for architecture options once the problem is clear
