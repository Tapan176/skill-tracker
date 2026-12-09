---
title: "The durable skills map"
summary: "An overview of the skill types that keep their value as AI writes more code: technical depth, judgement, ownership, communication, domain, people and AI leverage, with a self-assessment table."
parent: null
order: 20
level: beginner
tags: [career, skills, self-assessment]
updated: 2026-12-08
sources:
  - https://www.bls.gov/ooh/computer-and-information-technology/software-developers.htm
  - https://blog.google/technology/developers/dora-report-2025/
  - https://sre.google/sre-book/table-of-contents/
  - https://www.anthropic.com/research/impact-software-development
---

## TL;DR

Durable skills are the ones that stay valuable when producing code gets cheap: deep technical understanding, judgement about trade-offs, owning outcomes in production, clear communication, domain knowledge, working with people, and directing AI well. This page maps all seven, shows how they interact, and gives a self-assessment so you can pick where to invest first.

## Core idea

### Why a map and not a list

When code generation gets cheaper, the scarce parts of engineering are knowing **what** to build, **whether** it is right, and **who** is accountable if it is not. A flat list of "soft skills" hides that these skills compound with each other and with technical depth. A map makes the dependencies visible.

```mermaid
flowchart TD
  T["Technical depth"] --> J["Judgement"]
  D["Domain knowledge"] --> J
  J --> O["Ownership"]
  T --> O
  C["Communication"] --> O
  P["People skills"] --> C
  A["AI leverage"] --> T
  J --> A
  O --> V["Trusted, hard to replace"]
  C --> V
  A --> V
```

Read it as: depth and domain feed judgement; judgement plus depth enable ownership; communication and people skills let ownership scale beyond you; AI leverage multiplies everything but needs depth and judgement to be safe.

### The seven skill types

#### 1. Technical depth

What it is: understanding systems below the abstraction you use daily: how a database executes a query, what a TCP connection does, how memory and concurrency behave, how a build and deploy pipeline works.

Why it lasts: you cannot verify or debug what you do not understand. AI output is plausible by construction, and only depth lets you spot "plausible but wrong".

How to build: study fundamentals in the other roadmaps (operating systems, networking, databases, data structures, system design) and apply them in projects. Prefer breadth across the stack with depth in one or two areas (a **T-shaped** profile, see [[learning-how-to-learn]]).

#### 2. Judgement and problem framing

What it is: deciding what problem to solve, evaluating trade-offs, recognising irreversible choices, and knowing when "good enough" is right.

Why it lasts: judgement depends on context, values and consequences that are rarely fully written down. See [[problem-framing-product-thinking]] and [[systems-thinking-judgement]].

#### 3. Ownership and reliability

What it is: caring about the result in production, not just the pull request: debugging, incidents, monitoring, postmortems, follow-through.

Why it lasts: organisations need a named person who answers for a system. Accountability does not delegate to a model. See [[production-ownership]].

#### 4. Communication

What it is: writing (docs, RFCs, status updates), speaking (demos, design reviews), listening, async habits, explaining to non-engineers.

Why it lasts: most engineering failures are coordination failures. It also makes your work legible, which is how people get promoted. See [[communication-for-engineers]].

#### 5. Domain expertise

What it is: deep knowledge of the business area: payments rules, clinical workflows, market structure, security threat models, network operations.

Why it lasts: domain knowledge is slow to acquire, often tacit, and tied to trust. A generalist model can recite it but is not accountable for applying it. See [[domain-expertise]].

#### 6. People and leadership skills

What it is: mentoring, giving and receiving feedback, stakeholder management, influencing without authority, conflict handling.

Why it lasts: staff-level and management work is largely about aligning humans. See [[leadership-influence]].

#### 7. AI leverage

What it is: specifying work for agents, decomposing tasks, evaluating output, building internal AI tools, measuring whether AI actually helped.

Why it lasts, and the caveat: this skill is itself changing fast. The durable core is not a tool's menu but delegation, description, verification and responsibility. See [[ai-leverage-skill]].

### Skills vs tasks: the interaction

| Situation | Skills in play |
| --- | --- |
| AI writes a migration for you | Technical depth to review, ownership to roll back, communication to warn others |
| Customer reports intermittent errors | Production ownership, depth, domain, communication |
| Stakeholder asks for "a dashboard" | Problem framing, communication, domain |
| Team debates build vs buy | Judgement, business literacy ([[business-literacy]]), people |
| You inherit an agent workflow | AI leverage, depth, ownership of failure modes |

### Self-assessment

Score each row 1 to 5. Be strict: 5 means someone else would ask you for help on it.

| Skill | Evidence a 3 looks like | Evidence a 5 looks like | Your score |
| --- | --- | --- | --- |
| Technical depth | Can explain how the main tools you use work internally | Has fixed a hard bug at the layer below the abstraction | |
| Judgement | Can list trade-offs for a choice | Has changed a decision before it shipped and been right | |
| Ownership | Responds to alerts, writes fixes | Has led an incident and driven the postmortem actions to done | |
| Communication | Writes clear PR descriptions | Has written a design doc that changed a team's direction | |
| Domain | Knows basic terms of the product area | Is consulted by non-engineers on domain rules | |
| People | Gives useful code review | Has mentored someone to promotion or led a cross-team project | |
| AI leverage | Uses an assistant daily | Has a repeatable, measured agent workflow others adopt | |

How to use the result: pick the lowest score that also matters for your target role (see [[ai-resilient-roles]]), and the highest score you can push to 5 (your edge). Investing only in lowest scores makes you average; investing only in your strongest makes you brittle. A common mix is one deep strength, two solid supports and the rest at 3.

## Explained simply

Think of a hospital. Medical knowledge (technical depth) matters, but so does diagnosis under uncertainty (judgement), responsibility for the patient after the surgery (ownership), explaining to the family (communication), specialty knowledge such as cardiology (domain), teamwork on the ward (people) and using new equipment well (AI leverage). A new scanner does not remove the need for a doctor; it raises the bar on how well the doctor uses and questions it.

## Example

### A 90-day plan from the self-assessment

Suppose your scores are: depth 3, judgement 2, ownership 2, communication 3, domain 1, people 2, AI leverage 3, and you want a backend role in payments.

```text
Weeks 1-4   Ownership + depth
  - Take on-call shadowing or run a side project with uptime monitoring.
  - Read one incident postmortem a week; write your own for a past bug.
Weeks 5-8   Domain (payments)
  - Read how card payments flow (authorisation, capture, settlement, chargebacks).
  - Build a toy ledger with idempotent payment endpoints.
Weeks 9-12  Judgement + communication
  - Write two ADRs for decisions in the toy ledger (see systems-thinking-judgement).
  - Publish a short design write-up; ask two engineers to critique it.
Throughout  AI leverage
  - Use an agent for boilerplate, but write acceptance tests first and log where it erred.
```

### A one-line weekly check

```text
This week I got better at: ______  (evidence: ______)
I avoided: ______  (because: ______)
```

Writing evidence forces you to notice whether you are practising or just consuming.

## Pitfalls

- Treating "soft skills" as optional. Communication and ownership routinely decide promotions and who is trusted with critical systems.
- Treating "AI skills" as a list of tools. Tools turn over within months; delegation and verification last.
- Spreading evenly across all seven. Aim for one deep strength plus competence elsewhere.
- Self-rating without evidence. If you cannot name a concrete artefact (a doc, a fix, a decision), the score is a guess.
- Neglecting depth because AI is available. You then cannot detect subtle wrongness, which is the main risk of AI-generated work.
- Picking a domain by hype alone. Choose where you can sustain curiosity for years.
- Waiting for permission. Most of these skills are built by volunteering for ambiguous or operational work.

> **Note:** Durable does not mean guaranteed. These skills raise your odds and your options; no skill set removes labour-market risk, which is why [[independent-income]] and savings also belong in a plan.

## Revision questions

<details>
<summary>Why are technical depth and AI leverage listed together rather than as alternatives?</summary>

AI amplifies whatever judgement you bring. Without depth you cannot evaluate output, so you either over-trust or waste time re-checking everything. With depth, AI saves time on the parts you can verify quickly.

</details>

<details>
<summary>Which skill types are hardest for an AI model to substitute for, and why?</summary>

Ownership and accountability, domain-tied judgement and trust-based people work, because they involve responsibility, tacit context and relationships rather than producing an artefact.

</details>

<details>
<summary>How would you decide where to invest your next three months?</summary>

Score the seven skills with evidence, compare with what your target role requires, fix the lowest score that matters for that role, and keep pushing one strength. Define a concrete artefact per skill to avoid vague progress.

</details>

<details>
<summary>What is a T-shaped skill profile and why is it useful here?</summary>

Broad working knowledge across many areas (the bar) with deep expertise in one or two (the stem). Breadth lets you collaborate and spot cross-system problems; depth makes you the person consulted on hard problems.

</details>

<details>
<summary>Give an example where strong communication changes a technical outcome.</summary>

A design doc circulated before implementation exposes a conflicting requirement from another team, avoiding weeks of rework. The code quality is the same; the outcome differs because of written communication.

</details>

## Related

- [[ai-and-the-job-market]] for why these skills matter now
- [[problem-framing-product-thinking]]
- [[systems-thinking-judgement]]
- [[production-ownership]]
- [[communication-for-engineers]]
- [[domain-expertise]]
- [[ai-leverage-skill]]
- [[ai-resilient-roles]] for how skill mixes map to roles
