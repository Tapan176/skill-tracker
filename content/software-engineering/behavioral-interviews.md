---
title: "Behavioural interviews and the STAR method"
summary: "How to answer 'tell me about a time when...' questions: STAR and its variants, building a story bank, the common question categories, company value frameworks, worked examples, and what interviewers listen for."
parent: swe-interview-prep
order: 10
level: beginner
tags: [interview, behavioural, star, communication]
updated: 2026-12-09
sources:
  - https://www.techinterviewhandbook.org/behavioral-interview/
  - https://www.amazon.jobs/en/principles
  - https://www.themuse.com/advice/star-interview-method
  - https://www.levels.fyi/blog/
---

## TL;DR

A **behavioural interview** asks about past situations ("Tell me about a time you disagreed with a teammate") because past behaviour predicts future behaviour. Answer with the **STAR** structure (Situation, Task, Action, Result), focus on what *you* did, quantify the result and state what you learned. Prepare a **story bank** of 8-10 real stories that can be reshaped to cover most questions.

## Explained simply

### The problem, before any jargon

In a coding interview, you solve a problem while the interviewer watches. In a behavioural interview, the interviewer cannot watch you work with teammates, handle a crisis or take criticism. So they ask you to describe times when you did: "Tell me about a time you disagreed with a teammate."

The idea behind it: how you behaved in real situations is the best available predictor of how you will behave on their team.

Most people struggle with this round for three reasons. They have no story ready, so they ramble while inventing one. They say "we did this, we did that", so the interviewer cannot tell what *they* did. Or they tell the story but never say how it ended. The fix is preparation and a simple structure.

### The picture to keep in your head

Think of each answer as a **mini case study** with four parts, like a short film:

1. **Situation**: the opening scene. Where, when, who, what was at stake. One or two sentences.
2. **Task**: your role in the scene. What *you* were responsible for, and why it was hard.
3. **Action**: the middle of the film. The steps you took, in order, and why you chose them. This is the longest part, about half of your time. Say "I" for your own actions and "we" only for team context.
4. **Result**: the ending. What changed, with a number if you can (latency down 40%, shipped two days early), plus what you learned.

These four letters are **STAR**. It is a skeleton that stops you from rambling, forgetting your own role, or ending with nothing.

Where the picture breaks: a film can be any length. Aim for two to three minutes. Shorter has no evidence, longer loses the listener.

Variants exist (CAR is a shorter Context, Action, Result for phone screens; STARL adds a Learning step). They are the same idea.

### Step by step: building one answer by hand

Question: "Tell me about a time you disagreed with a teammate on a technical decision."

Start from rough bullet notes, not a script:

1. **Pick a real story** from work, an internship, a project or open source. Say: building an order-export feature with a team of four, three weeks to deadline.
2. **Situation** (about 15% of time): "Our team of four was building an order-export feature. The deadline was in three weeks."
3. **Task** (about 10%): "A teammate wanted a custom queue; I thought a managed queue service was safer. I had to resolve it without delaying delivery."
4. **Action** (about 55%): list your steps in order. Asked him to explain his reasoning (he feared cost and latency). Wrote a one-page comparison and ran a small load test: the managed service met the 200 ms target at about 30 USD a month. Shared it before the meeting so he could challenge it. He found a missing case (retries); we added it. In the meeting we agreed, and I wrote the retry wrapper while he owned monitoring.
5. **Result** (about 20%): "Shipped two days early, no queue incidents in two months. He reused my comparison template." Then the lesson: share data before the meeting and let the other person improve it.
6. Time it aloud. If it runs over three minutes, cut detail from Situation first.

(The numbers here are illustrative. Use your own real ones.)

Notice what makes it work: the Action shows listening, evidence and teamwork; the Result has numbers; the lesson is specific.

### Build a story bank, not 50 scripts

You cannot prepare an answer for every question. Instead, prepare 8 to 10 real stories, each written as five bullet lines (situation, 4 to 5 key actions, result with numbers, lesson). Cover:

- your biggest technical project
- a production bug or outage
- a disagreement
- something that failed
- helping or mentoring someone
- improving a process or tool
- a tight deadline
- learning something new fast
- going beyond your job
- working with a difficult stakeholder

One story can answer several questions. "Production outage" can serve "stay calm under pressure", "customer focus" and "dive deep". At large companies with published values (Amazon's Leadership Principles, for example), tag each story with two or three of those values and read the company's current list. If you are early in your career, internships, group projects, hackathons and volunteering count. The competency matters, not the setting.

### Questions that are not "tell me about a time"

- **Hypothetical** ("What would you do if a teammate kept missing deadlines?"): explain your process step by step, then add a short real example if you have one.
- **Opinion** ("What makes a good code review?"): state a principle, then give a brief example.
- **Motivation** ("Why this company? Why are you leaving?"): be specific and focus on what you want, never on bashing your employer.
- **"Tell me about yourself"**: a 90-second story of past, present, future.
- **Project deep dive**: expect follow-ups on your exact role, trade-offs and what you would change.

Expect follow-ups on every story: "What was your specific contribution?", "What did the data show?", "What would you do differently?" Keep the numbers, tool names and dates in your notes.

### How you will use this

- Two weeks before interviews: write the story bank. Practise each story aloud with a timer.
- When a question comes: take one breath, pick the matching story, say the Situation in one sentence, and get to your Action quickly.
- Check yourself for warning signs: no "I", no number in the Result, blaming someone, five minutes of rambling, or the same project for every story.
- Never share confidential details. Say "a large retail client" and "about 30% faster" instead.
- Prepare 3 to 5 questions to ask at the end (team practices, growth, on-call, how success is measured).
- For the next steps in the process, see [[swe-interview-prep]] and [[resume-and-job-search]].

## Core idea

### Why companies ask these questions

Coding rounds show you can solve problems; behavioural rounds estimate whether you will be a reliable, collaborative and growing teammate. Interviewers use a rubric with **competencies** (such as ownership, communication, handling conflict, dealing with ambiguity, learning from failure) and look for **signals** in your story. At senior levels this round often carries as much weight as system design, and a "no hire" here can sink an otherwise strong loop.

### The STAR method and its variants

| Method | Parts | Best for |
| --- | --- | --- |
| **STAR** | Situation, Task, Action, Result | Default; almost every question |
| **STARL** (or STAR+L) | STAR plus Learning | Failure, conflict, feedback questions; shows growth |
| **CAR** | Context, Action, Result | Short answers, phone screens, recruiter calls |
| **SOAR** | Situation, Obstacle, Action, Result | Challenge or "tough situation" questions |
| **PAR** | Problem, Action, Result | Resume bullets and quick examples |
| **PREP** | Point, Reason, Example, Point | Opinion or situational ("how would you...") questions |

STAR in detail:

- **Situation** (10-15% of your time): where, when, team size, the stakes. One or two sentences.
- **Task** (10%): your specific responsibility or goal. Why it was hard.
- **Action** (50-60%): the steps *you* took, in order, with reasoning. Use "I" for your actions, "we" for team context. This is the heart of the answer.
- **Result** (15-20%): the measurable outcome (latency down 40%, release shipped 2 weeks early, 3 teammates adopted the tool) plus what you learned or would change.

Target length is 2-3 minutes per story. Longer answers lose the interviewer; shorter ones lack evidence.

```mermaid
flowchart LR
  S["Situation: context and stakes"] --> T["Task: your responsibility"]
  T --> A["Action: what you did and why"]
  A --> R["Result: measurable outcome"]
  R --> L["Learning: what you changed"]
```

### Types of behavioural question

Interviewers use several formats, and your answer shape differs.

1. **Past-behaviour questions**: "Tell me about a time you...". Answer with STAR.
2. **Situational (hypothetical) questions**: "What would you do if a teammate keeps missing deadlines?" Describe your approach step by step, then back it with a short real example if you have one.
3. **Opinion or values questions**: "What makes a good code review?" State a principle, then a brief example.
4. **Motivation questions**: "Why this company? Why this role? Why are you leaving?" Be specific and positive.
5. **Background walk-through**: "Tell me about yourself", "Walk me through your resume". A 90-second narrative: past, present, future.
6. **Deep-dive on a project**: "Explain the hardest technical project you worked on." Expect probing follow-ups about design, trade-offs, your exact role and what you would do differently.

### Question categories and what they test

| Category | Example question | Signal they want |
| --- | --- | --- |
| Conflict | "Tell me about a disagreement with a coworker." | Listens, uses data, seeks shared goal, relationship intact |
| Failure | "Describe a project that failed." | Honest ownership, no blame, concrete lesson, changed behaviour |
| Ownership | "A time you went beyond your job description." | Initiative, follows through, cares about outcome |
| Leadership without authority | "Tell me about influencing others without being their manager." | Persuasion, empathy, driving alignment |
| Ambiguity | "A time you had unclear requirements." | Asks questions, makes assumptions explicit, iterates |
| Deadline and prioritisation | "Too much to do, how did you decide?" | Framework for trade-offs, communicates early |
| Feedback | "Hardest feedback you received." | Humility, acts on feedback |
| Mentoring | "A time you helped a junior." | Teaching, patience, multiplier effect |
| Technical decision | "A tough design decision." | Weighs options, trade-offs, involves stakeholders |
| Customer focus | "Time you improved something for users." | Uses user data and empathy |
| Production incident | "Biggest outage you handled." | Calm triage, mitigation first, root cause, prevention |
| Disagree and commit | "Time you disagreed with a decision." | Voices view, then supports the decision |

### Company value frameworks

Many large companies publish values and map questions to them. Examples: Amazon's **Leadership Principles** (Customer Obsession, Ownership, Invent and Simplify, Are Right A Lot, Learn and Be Curious, Hire and Develop the Best, Insist on the Highest Standards, Think Big, Bias for Action, Frugality, Earn Trust, Dive Deep, Have Backbone; Disagree and Commit, Deliver Results, and more recent additions such as Strive to be Earth's Best Employer and Success and Scale Bring Broad Responsibility; check the current list on the official page). Google asks about "Googleyness" and leadership, Meta about collaboration and impact, and Microsoft about growth mindset. Read the company's published values and tag each story with 2-3 of them. In Amazon-style loops each interviewer is assigned specific principles and probes with several follow-ups, so you need more stories (often 10-12) and the follow-up "what was your exact contribution?" is guaranteed.

### Building a story bank

Make a table of 8-10 stories from work, internships, university, open source or personal projects. Each story should be real, recent (last 2-3 years where possible), and carry a clear outcome. Aim for coverage:

| Story | Competencies it can serve |
| --- | --- |
| Biggest technical project | Ownership, technical decision, ambiguity |
| Production bug or outage | Calm under pressure, dive deep, customer focus |
| Disagreement with teammate or manager | Conflict, disagree and commit |
| Something that failed | Failure, learning |
| Mentoring or onboarding someone | Leadership, hiring and developing others |
| Process or tool improvement | Initiative, invent and simplify |
| Tight deadline or scope cut | Prioritisation, communication |
| Learned a new technology fast | Learn and be curious, ambiguity |
| Went above and beyond | Ownership, bias for action |
| Working with difficult stakeholder | Influence, empathy |

For each story write bullet notes (not a script): situation in one line, your 4-5 key actions, numbers for the result, the lesson. Practise aloud until you can tell it in 2 minutes without reading.

If you are early career, use internships, projects, hackathons, group assignments, volunteering, part-time jobs and open source. The competency matters, not the setting.

### Handling the follow-ups

Interviewers dig: "What was your specific contribution?", "What would you do differently?", "What did your manager say?", "What was the data?" Keep numbers, names of tools and dates ready. Make sure every claim is something you can defend.

### Negative and delicate questions

- **Weakness**: name a real, non-fatal weakness and the steps you are taking (not a disguised strength like "I work too hard").
- **Why are you leaving?** Focus on what you seek (growth, scope, domain), never bash your employer.
- **Gap in resume**: be brief and factual; say what you did (learning, family, health) and what you are doing now.
- **Salary expectations**: see [[resume-and-job-search]].

## Example

### Worked STAR answer: conflict

Question: "Tell me about a time you disagreed with a teammate on a technical decision."

> **Situation.** In my last internship our team of four was building an order-export feature. The deadline was in three weeks.
>
> **Task.** A teammate wanted to build a custom queue; I thought a managed queue service would be safer. I had to resolve it without delaying delivery.
>
> **Action.** First I asked him to walk me through his reasoning and learned that he was worried about vendor cost and latency. I wrote a one-page comparison with a small load test showing the managed service met our 200 ms target at about 30 USD a month. I shared it with him before the meeting so he could challenge the numbers, and he found one missing case (retries), which we added. In the team meeting we agreed to use the managed queue and I volunteered to write the retry wrapper, while he owned monitoring.
>
> **Result.** We shipped two days early with no queue incidents in the first two months. He later reused the comparison template for another decision. I learned that disagreements go better when I share data before the meeting and let the other person improve it.

Why it works: the situation is brief, the action shows listening, evidence and collaboration, the result has numbers, and the learning is concrete. (Numbers here are illustrative; use your own real ones.)

### Worked STAR answer: failure

Question: "Tell me about a time you failed."

> **Situation/Task.** I was responsible for a database migration for a small internal tool. **Action.** I tested on a copy, but not on data volume similar to production, so the migration locked a table for eleven minutes during business hours. I immediately alerted my manager, rolled back, posted a status message and wrote a short incident review. **Result.** The tool was down for roughly 15 minutes in total. I then added a checklist (test on production-sized data, run off-peak, have a rollback plan) that the team adopted for later migrations, and the next three ran without issues.

### A story-bank note template

```markdown
## Story: Checkout latency fix (Ownership, Dive deep, Deliver results)
S: Checkout p95 latency was 3.2s, conversion dropping (team of 5, Q3)
T: I owned finding the cause; target under 1s
A: 1) added tracing, 2) found N+1 queries in the cart service, 3) batched queries and added an index,
   4) added a load test to CI, 5) wrote a postmortem-style doc
R: p95 3.2s -> 0.8s, conversion +4% (measured by analytics), pattern reused by 2 other services
L: Measure first; add performance tests so regressions are caught
```

### Answering "Tell me about yourself" in 90 seconds

```
Present: "I'm a backend developer with two years of experience building APIs in Python."
Past: "At X I owned the payments service and cut incident count by half."
Future: "I'm looking for a role with larger scale and more ownership, which is why Company Y interests me."
```

## Pitfalls

- **Saying "we" instead of "I"**. Describe your personal actions and decisions, while crediting the team.
- **No result or a vague one** ("it went well"). Quantify: time saved, errors reduced, users affected, revenue, or at least a clear qualitative outcome.
- **Blaming others** in conflict or failure stories. It signals low ownership; describe their perspective fairly.
- **Choosing a story where you were the hero and everyone else was wrong**, or a "failure" that is a humble-brag.
- **Rambling for five minutes** or reciting a memorised script. Use bullet notes and keep to 2-3 minutes.
- **Fabricating or exaggerating**. Follow-up questions expose it quickly, and many companies verify through references.
- **Using only one story for everything** or all stories from the same project. Show range.
- **Skipping the learning**, especially in failure and feedback questions.
- **Not asking questions at the end**. Prepare 3-5 thoughtful ones (team practices, growth, on-call, how success is measured).

> **Note:** Never share confidential details (customer names, internal numbers under NDA). Abstract them ("a large retail client", "about 30% faster") and keep the story just as convincing.

## Revision questions

<details>
<summary>What is the STAR method and what part should take the most time?</summary>

STAR is Situation, Task, Action, Result. The Action should take roughly half the answer because it shows your personal decisions and behaviour. The Result should be measurable, and adding a short Learning (STARL) is valuable for failure and conflict questions.

</details>

<details>
<summary>Tell me about a time you failed.</summary>

Pick a real failure with moderate stakes, own your part without blaming others, describe the immediate response (mitigation and communication), what you changed afterwards (process, tests, checklist) and show later evidence that the change worked. Avoid fake failures like "I care too much".

</details>

<details>
<summary>How do you prepare for a loop with many behavioural questions, such as an Amazon-style one?</summary>

Read the company's published principles or values, build a story bank of 8-12 real stories mapped to them, write bullet notes with numbers, practise aloud, and prepare for deep follow-ups on your exact contribution, the data, and what you would do differently. Make sure no single project supplies every story.

</details>

<details>
<summary>How do you answer a hypothetical question such as "What would you do if you disagreed with your manager?"</summary>

Explain a clear process: seek to understand their reasoning, share your view with data in private, propose options, escalate only if necessary, and commit to the final decision once made. Then reinforce it with a short real example where you applied that approach.

</details>

<details>
<summary>What is the difference between "I" and "we" in a story, and why does it matter?</summary>

"We" describes team context; "I" describes your own actions. Interviewers evaluate you, so every key decision and action must be clearly attributable to you. Overusing "we" hides your contribution and invites a follow-up asking what you personally did.

</details>

## Related

- [[swe-interview-prep]] for the full interview process and prep plan
- [[resume-and-job-search]] for turning stories into resume bullets
- [[code-review-collaboration]] for collaboration scenarios you may be asked about
- [[system-design/system-design-interview]] for the other round that tests senior judgement
- [[career/communication-for-engineers]] for communication skills beyond the interview
- [[career/leadership-influence]] for leadership stories without authority
- [[career/career-strategy-negotiation]] for offer and negotiation strategy
