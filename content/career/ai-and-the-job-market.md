---
title: "How AI is changing software jobs"
summary: "A task-level view of what AI automates and augments in software work, what dated evidence says about hiring, the entry-level squeeze and where demand holds or grows. No hype, no doom."
parent: null
order: 10
level: beginner
tags: [career, ai, job-market]
updated: 2026-12-08
sources:
  - https://www.bls.gov/opub/ted/2026/artificial-intelligence-information-technology-and-employment-2024-34.htm
  - https://spectrum.ieee.org/ai-impact-on-job-market
  - https://metr.org/blog/2025-07-10-early-2025-ai-experienced-os-dev-study/
  - https://www.anthropic.com/research/impact-software-development
  - https://blog.google/technology/developers/dora-report-2025/
---

## TL;DR

AI automates **tasks**, not whole jobs, and software jobs are bundles of many tasks. Evidence as of December 2026 points to a mixed picture: official projections still show software developer employment growing, while payroll data suggests early-career hiring has been squeezed since late 2022. The practical response is to move up the value chain: specify, verify, own outcomes and understand a domain, rather than compete with a model at producing first-draft code.

## Core idea

### Jobs are bundles of tasks

An **occupation** such as "software engineer" is a bundle of **tasks**: understanding a request, designing, writing code, testing, reviewing, debugging in production, explaining trade-offs to a product manager, mentoring. Economists analyse automation at the task level because a technology can take over some tasks while the job itself changes shape or even grows.

Two words matter:

- **Automation**: the AI performs the task end to end with little human involvement (for example, generating boilerplate, a unit test or a small refactor).
- **Augmentation**: the AI and the human collaborate, and the human stays in the loop (for example, brainstorming a design, explaining unfamiliar code, reviewing).

```mermaid
flowchart LR
  A["Feature request"] --> B["Clarify the problem"]
  B --> C["Design and trade-offs"]
  C --> D["Write code"]
  D --> E["Test and review"]
  E --> F["Deploy and operate"]
  F --> G["Learn and iterate"]
```

In that chain, "Write code" and parts of "Test" are where current tools are strongest. "Clarify the problem", "Design and trade-offs", "Deploy and operate" and "Learn and iterate" depend on context, accountability and judgement that live outside the code. This is the main reason the durable skills in [[durable-skills-map]] cluster around the edges of the chain.

### What the evidence says (dated)

Treat each number below as a snapshot with a method and caveats, not a law of nature.

1. **Official projections still show growth.** The US Bureau of Labor Statistics (BLS) article dated 16 July 2026 reports projected employment growth for software developers of 15.8 percent over 2024 to 2034 (about 267,700 jobs), the largest increase among the AI- and IT-related occupations it lists. BLS ties part of this growth to adoption of AI and IT. The same article names occupations facing projected declines, such as customer service representatives (-5.5 percent). Projections are models built on assumptions; they can be wrong in either direction.
2. **Early-career software employment fell.** A Stanford Digital Economy Lab paper (Brynjolfsson, Chandar and Chen, August 2025, using ADP payroll data through July 2025) found that employment of workers aged 22 to 30 in the most AI-exposed occupations, including software engineering, declined since late 2022, while mid-career and senior employment stayed stable or grew. Occupations where AI mostly augments did not show the same decline. The authors and commentators caution that other forces, such as interest rates and post-2021 over-hiring corrections, also affect junior hiring. Correlation is not proof of cause.
3. **Adoption is near universal; trust is not.** The 2025 DORA report (Google Cloud, 23 September 2025, about 5,000 respondents) reports roughly 90 percent AI adoption among software professionals, a median of about two hours per day working with AI, and a "trust paradox": only about a quarter report a lot or great deal of trust in AI output. It finds AI adoption now associated with higher delivery throughput, and describes AI as an amplifier of existing team strengths and weaknesses.
4. **Productivity claims are contested.** A randomized controlled trial by METR (published July 2025, 16 experienced developers, 246 real issues in mature open-source repositories, tools of early 2025) measured developers taking 19 percent longer with AI allowed, while believing they were about 20 percent faster. The authors stress this is a narrow setting and early-2025 tooling, and they have published later updates; do not generalise it to all work. The lesson is that perceived speed and measured speed can differ, so measurement matters (see [[ai-leverage-skill]]).
5. **Usage is shifting toward delegation in coding.** Anthropic's Economic Index analysis of software development (28 April 2025, data from a week in April 2025) found 79 percent of Claude Code conversations were classified as automation versus 49 percent on Claude.ai, with web and UI work dominant. It describes classification limits and a sample excluding API and enterprise plans. It measures how tools are used, not job losses.

### The entry-level squeeze

Why would juniors be hit first even if seniors are not replaced?

- Many junior tasks are well-specified and low-context: small bug fixes, CRUD endpoints, tests, scripts. These are the tasks tools do best.
- Companies historically used these tasks as an apprenticeship. If a senior with an agent can do them, the marginal junior looks less valuable in the short run.
- Hiring is a cost decision made under uncertainty; some firms pause junior hiring while they work out how teams should operate.

The counter-arguments are also real. Senior capacity needs a pipeline; teams that stop hiring juniors lose future seniors; lower cost per feature increases demand for software (a pattern economists call the **Jevons paradox**, where cheaper use of a resource increases total use, though it is not guaranteed here). So the honest summary is: **the entry on-ramp has narrowed and changed, not necessarily closed.** Juniors who can show verified, real, shipped work and AI fluency compete better.

### Where demand holds or grows

Based on the task view, demand is more resilient where the work has one or more of:

- **High consequence of error**: payments, health, aviation, security, infrastructure. Someone must be accountable. See [[production-ownership]].
- **Heavy context and integration**: legacy systems, messy data, many stakeholders. See [[domain-expertise]].
- **Ambiguity**: the problem is not yet defined. See [[problem-framing-product-thinking]].
- **Building and operating AI systems themselves**: evaluation, reliability, security, data and infrastructure. See [[ai-resilient-roles]].
- **Human trust work**: leading teams, customer-facing engineering, mentoring. See [[leadership-influence]].

### Three scenarios, honestly

| Scenario | Rough shape | What helps you |
| --- | --- | --- |
| Tools plateau at strong assistants | Productivity up modestly, teams smaller or output larger | Fundamentals, ownership, domain |
| Agents handle most routine implementation | Fewer pure implementers, more specifiers and verifiers | Specification, evaluation, system judgement |
| Rapid broader automation | Large uncertainty across white-collar work | Adaptable skills, savings, network, optionality |

Nobody knows which scenario occurs. A good plan performs acceptably in all three, which is what the rest of this roadmap aims at.

## Explained simply

Imagine a restaurant kitchen gets a machine that chops vegetables perfectly. The chopping job (a task) is automated. Restaurants do not stop needing cooks: they still need menu design, taste, timing, hygiene, handling a rush and dealing with a supplier who is late. But the person hired only to chop is in a worse position, and the person who can run the whole kitchen is in a better one.

Software is similar. Typing out code is the chopping. Knowing what to build, why, how it fails and who cares when it breaks is the kitchen.

## Example

### Worked exercise: decompose your own job

List your last week of work as tasks and tag each one. This turns a vague fear into a plan.

```text
Task                                   Time  AI role        Context needed   Error cost
Write CRUD endpoint for orders          3h   automate       low              low
Debug flaky payment webhook test        4h   augment        high             medium
Meet PM to clarify refund rules         1h   none           high             high
Review teammate's migration PR          1h   augment        high             high
Write incident summary                  1h   augment        high             medium
```

Rules of thumb for reading your table:

- Low context plus low error cost: expect automation. Do these faster, but do not build your identity on them.
- High context plus high error cost: this is your durable zone. Spend deliberate effort getting better here.
- Augment tasks: this is where AI fluency pays, using tools to go faster while you keep the judgement.

### Worked scenario: two junior profiles

Priya and Sam both finished a degree in 2026.

- Priya's portfolio: five tutorial clones, all generated with AI, none deployed, no tests, cannot explain the code.
- Sam's portfolio: one small deployed app used by 20 real people (a club), with tests, a written design note, a monitored uptime page, three issues fixed after user feedback, and a short post on what broke and why.

Both used AI heavily. A hiring manager screening for "can this person own an outcome and verify AI output?" sees evidence for Sam and none for Priya. This is the signal difference described in [[personal-brand-open-source]].

### A template: weekly "market read" habit

```text
Every Sunday, 20 minutes:
1. Read 5 job postings for the role you want. Count recurring skills not in your skills list.
2. Note one thing an AI tool did well this week and one thing it got wrong.
3. Update a one-line goal: "In 90 days I will have shipped X to real users."
```

## Pitfalls

- Reading one statistic as destiny. A 19 percent slowdown in one trial, or a 15.8 percent projected growth, each describes a specific setting or model; neither predicts your next interview.
- Confusing "AI can write the code" with "AI can own the outcome". Code is a cost in a larger delivery chain with testing, operations and accountability.
- Treating all roles as equal. The squeeze reported in studies is concentrated in early-career and highly exposed tasks; seniors and specialised roles show different patterns.
- Panicking into constant tool-hopping. Tools change quarterly; the skills in this roadmap change slowly. Learn one or two tools well, then keep them current ([[learning-how-to-learn]]).
- Ignoring AI entirely. DORA reports near-universal adoption; refusing to learn tools is a competitive disadvantage, not a principle.
- Trusting secondary summaries. Headlines such as "X percent of junior jobs gone" are often repeated without method. Prefer the primary paper or agency page and check the date.
- Skipping fundamentals because the model "knows" them. You cannot verify what you do not understand; see [[ai-productivity/reviewing-ai-code]].

> **Note:** All labour-market figures here are dated snapshots as of December 2026. Re-check the cited sources before quoting them in an interview or an essay.

## Revision questions

<details>
<summary>Why do economists analyse AI impact at the task level rather than the job level?</summary>

Because jobs are bundles of tasks with different exposure. AI may take over some tasks (drafting code) while others (clarifying requirements, being accountable for production) remain. A job can therefore change shape, shrink, or grow depending on which tasks dominate and on demand effects.

</details>

<details>
<summary>What is the difference between automation and augmentation, and why does it matter for your career?</summary>

Automation means the AI performs the task end to end; augmentation means a human and AI collaborate. Research such as the Stanford payroll study reported declines concentrated where AI automates, and not where it mainly augments. So prefer building skills and working practices that put you in the verifying, deciding role.

</details>

<details>
<summary>What did the METR randomized trial show, and what are its limits?</summary>

With 16 experienced open-source developers on 246 real issues, early-2025 AI tools made them 19 percent slower on average, though they believed they were faster. Limits: small developer sample, mature codebases they knew well, early-2025 tools, and later updates exist. It shows perception can diverge from measurement, not that AI never helps.

</details>

<details>
<summary>Why might entry-level engineers be hit hardest, and what counter-forces exist?</summary>

Junior work is often well-specified and low-context, which suits current tools, and firms may delay hiring while rethinking team structure. Counter-forces: the senior pipeline needs juniors, cheaper software may raise demand, and macro factors such as interest rates also affect hiring, so causation is not settled.

</details>

<details>
<summary>What properties make a software task or role more resilient to automation?</summary>

High error consequence with a need for accountability, heavy context and integration, ambiguous problem definition, building or operating AI systems, and human trust work such as leadership and customer engineering.

</details>

## Related

- [[durable-skills-map]] for the skill categories that hold value
- [[ai-resilient-roles]] for concrete roles and what they need
- [[ai-leverage-skill]] for turning AI from a threat into leverage
- [[learning-how-to-learn]] for keeping up without burnout
- [[ai-productivity/ai-coding-tools-compared]] for the tools themselves
- [[ai-productivity/agentic-coding-workflow]] for working with coding agents
- [[ai-engineering/ai-fluency]] for the Delegation, Description, Discernment and Diligence framework
