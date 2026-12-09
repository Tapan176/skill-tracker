---
title: "The durable skills map"
summary: "An overview of the skill types that keep their value as AI writes more code: technical depth, judgement, ownership, communication, domain, people and AI leverage, with a self-assessment table."
parent: null
order: 20
level: beginner
tags: [career, skills, self-assessment]
updated: 2026-12-09
sources:
  - https://www.bls.gov/ooh/computer-and-information-technology/software-developers.htm
  - https://blog.google/technology/developers/dora-report-2025/
  - https://sre.google/sre-book/table-of-contents/
  - https://www.anthropic.com/research/impact-software-development
---

## TL;DR

Durable skills are the ones that stay valuable when producing code gets cheap: deep technical understanding, judgement about trade-offs, owning outcomes in production, clear communication, domain knowledge, working with people, and directing AI well. This page maps all seven, shows how they interact, and gives a self-assessment so you can pick where to invest first.

## Explained simply

### The problem, before any jargon

When a tool can write a working function in seconds, "I can write code" stops being a rare skill. So which skills stay valuable? Guessing leads to two bad habits: panicking and learning whatever is trending, or ignoring the change and hoping. This topic gives you a map of the skills that are still scarce when producing code is cheap, so you can decide where to invest your limited time.

The scarce parts of engineering are knowing **what** to build, **whether** it is right, and **who** is accountable if it is not. A flat list of "soft skills" hides the fact that these skills depend on each other. A map shows the dependencies.

### The picture to keep in your head

Think of a hospital. Medical knowledge matters, but so does everything around it.

- **Technical depth** is medical knowledge: knowing how the body (the system) really works under the surface. It is what lets you tell a plausible answer from a correct one.
- **Judgement and problem framing** is diagnosis under uncertainty: deciding what is actually wrong and which treatment is worth the risk.
- **Ownership** is responsibility for the patient after the surgery: caring about the result in production, not just the pull request.
- **Communication** is explaining to the patient's family, and writing clear notes so the next shift knows what happened.
- **Domain expertise** is specialty knowledge, such as cardiology: the rules and failure modes of one field.
- **People and leadership skills** is teamwork on the ward: mentoring, feedback, aligning others.
- **AI leverage** is using new equipment well. A better scanner does not remove the need for a doctor. It raises the bar on how well the doctor uses and questions it.

The analogy breaks in that a hospital has a fixed set of jobs, while you can hold several of these skills at once and shift your mix over time.

### How the pieces fit

Depth and domain knowledge feed judgement. Judgement plus depth make ownership possible. Communication and people skills let your ownership scale beyond what you can do alone. AI leverage multiplies everything, but it needs depth and judgement to be safe, because you cannot review what you do not understand.

### Step by step: one situation, all the skills

Take a concrete case. An AI agent writes a database migration for you (a script that changes the structure of a production table). Here is where each skill shows up.

1. **Technical depth.** You read the migration and notice it adds a column with a default value to a very large table. You know that on some databases this can lock the table while it rewrites every row. Without depth, the migration looks fine.
2. **Judgement.** You weigh the options: run it in a quiet window, split it into smaller steps, or choose a different design. You also decide how reversible it is.
3. **Domain knowledge.** You know this table holds payment records, which are audited, so deleting or rewriting data in place is not acceptable.
4. **Ownership.** You write a rollback plan before running anything, and you decide who watches the dashboards during the change.
5. **Communication.** You warn the support team and the product manager about the maintenance window, in a short message that says impact, time and what to do if something goes wrong.
6. **People skills.** You walk the junior engineer who prompted the agent through why you stopped and rewrote the plan, without blame.
7. **AI leverage.** You ask the agent for a safer, step-by-step version and for evidence (a test run on a copy of the data), instead of trusting its first answer.

No single skill carried the whole situation. That is the point of the map: the skills compound.

### Step by step: using the self-assessment

Score each of the seven skills from 1 to 5. Be strict: a 5 means someone else would ask you for help on it, and a 3 means you can do the basics well. Here is one engineer's example (made-up):

| Skill | Score |
| --- | --- |
| Technical depth | 4 |
| Judgement | 3 |
| Ownership | 2 |
| Communication | 3 |
| Domain | 2 |
| People | 3 |
| AI leverage | 4 |

The average is (4 + 3 + 2 + 3 + 2 + 3 + 4) / 7 = 21 / 7 = 3.0. The average is not the useful part. Use two rules:

- **Fix the lowest score that matters for your target role.** If you want an SRE or platform role (see [[ai-resilient-roles]]), ownership at 2 is the gap, so join an on-call rotation and write postmortems. See [[production-ownership]].
- **Push your best score toward 5.** This is your edge. Here, technical depth at 4 is the candidate.

Investing only in your lowest scores makes you average. Investing only in your strongest makes you brittle. A common healthy mix is one deep strength, two solid supports, and the rest around 3.

### The seven skills, with where to read more

- **Technical depth:** understanding systems below the abstraction you use daily. Prefer breadth across the stack with depth in one or two areas (a "T-shaped" profile). See [[learning-how-to-learn]].
- **Judgement and problem framing:** deciding what is worth solving and weighing trade-offs. See [[problem-framing-product-thinking]] and [[systems-thinking-judgement]].
- **Ownership and reliability:** answering for a system in production. See [[production-ownership]].
- **Communication:** writing, speaking, listening, async habits. See [[communication-for-engineers]].
- **Domain expertise:** deep knowledge of one field. See [[domain-expertise]].
- **People and leadership:** mentoring, feedback, influence without authority. See [[leadership-influence]].
- **AI leverage:** delegating, specifying, verifying and measuring AI work. The tools change fast, so the durable core is delegation, description, verification and responsibility. See [[ai-leverage-skill]].

### How you will use this

- Do the self-assessment once now, and again every six months.
- When you plan next quarter's learning, pick one skill to raise, not seven.
- When a project comes up, ask which skills it exercises and volunteer for the ones you are weakest at, with a safety net.
- When something goes wrong at work (a risky AI change, a customer reporting intermittent errors, a vague request for "a dashboard", a build-versus-buy debate), list which of the seven skills it needed. Notice which you reach for without thinking, and which you skip.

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
