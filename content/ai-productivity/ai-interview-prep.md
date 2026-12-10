---
title: "Using AI to prepare for interviews"
summary: "How to use AI as a practice partner for coding, system design, behavioural and take-home interviews, plus resume review and company research, with a rubric method and clear integrity rules about AI in live interviews."
parent: null
order: 90
level: beginner
tags: [interviews, career, ai-tools, productivity]
updated: 2026-12-09
sources:
  - https://academy.claude.com/courses/ai-fluency-for-students/ai-in-career-planning
  - https://academy.claude.com/use-cases/plan-your-career-path
  - https://academy.claude.com/courses/ai-fluency-framework-foundations
  - https://www.pramp.com/
  - https://www.tryexponent.com/
---

## TL;DR

AI is a tireless, free practice partner: it can run mock interviews, grade your answers against a rubric, tighten your resume, and summarise a company before you talk to it. It cannot replace actually solving problems yourself, and using it to answer questions during a live interview is usually cheating unless the employer explicitly allows it. Use it to find your weak spots, then practise without it until the weak spots disappear.

## Explained simply

### The problem, before any jargon

An interview tests whether you can do something live, under time pressure, in front of a stranger: solve a problem while talking, design a system, tell a clear story about your past work. You cannot learn that by reading. You learn it by **deliberate practice**: attempt something, get specific feedback, fix your weakest part, try again. The slow part has always been feedback. A friend is busy, a paid mock interview costs money, and waiting days between attempts kills momentum.

AI shortens the feedback step to seconds, and it is available at any hour. That is the good news. The bad news is a trap: you ask the AI for the answer first, you read it, it makes sense, and you feel prepared. But understanding an explanation is not the same as producing a solution from a blank page with a clock running. So the rule of the whole topic is simple: **attempt first, look second**.

A second, separate problem is honesty. Using AI to practise is fine. Using it secretly during a live interview is usually cheating, and the next section explains how to stay on the right side of that line.

### The picture to keep in your head

Think of a gym. A personal trainer who spots you and corrects your form is great. A trainer who lifts the weights for you makes you look strong for a day and weaker over time. Use the AI as the trainer, not as the person lifting.

The practice loop has five steps, and each one maps to a real action:

1. **Attempt alone, timed.** You do the problem or the answer yourself.
2. **Get feedback with a rubric.** A **rubric** is a list of dimensions to score (for coding: understanding the problem, approach, correct code, testing, communication). You ask the AI to score each row and quote evidence from what you wrote. Without a rubric, AI feedback tends to be vague and too kind.
3. **Note the weakest area.**
4. **Drill that area without AI.**
5. **Repeat with a new problem.**

Where the analogy breaks: a real interviewer interrupts, stays silent, looks unimpressed and adds pressure. AI chat does none of that, so mix in humans before the real thing.

### Step by step: one mock behavioural answer

Scenario: the question is "Tell me about a time you disagreed with a teammate." Behavioural answers are framed with **STAR**: Situation (the context), Task (what you were responsible for), Action (what you did), Result (what happened).

1. **Write your answer first, from a real project.** Say you write: "We disagreed on the database choice. We talked it through and eventually agreed, and it worked out."
2. **Ask for critique, not a rewrite.** Prompt: "Critique this as a hiring manager. Is the Situation brief, is my personal action clear, is there a measurable result, does it show learning? Do NOT rewrite it with new facts. Ask me questions where details are missing."
3. **Read the gaps.** Typical output: the Action is vague ("we talked"), there is no number in the Result, and "we" hides what you personally did. It asks: "What was the measurable outcome of the compromise?"
4. **Supply true facts.** You add: you benchmarked both options for two days, presented a one-page comparison, and the chosen option cut query time from 800 ms to 200 ms (your real numbers, not invented ones).
5. **Rewrite it yourself, say it aloud, time it.** Aim for two to three minutes.

The AI found the holes. You filled them with facts only you have. Never let it invent a story: interviewers dig, and made-up detail collapses.

### Practising each interview type

- **Coding.** Use a **hint ladder**: "Never give me the solution. Give hint level 1 (pattern name only), then level 2 (key idea) only if I ask." Or ask the AI to act as a mock interviewer who gives one problem, answers clarifying questions and says nothing about the solution; when you are done it asks for time and space complexity and an edge case. Then ask for variations on the same pattern, so you do not just memorise one problem. See [[dsa/dsa-interview-patterns]].
- **System design.** Talk through a design aloud or in writing, then ask the AI to play a skeptical staff engineer: "what breaks at 10x load, what is the single point of failure, what did I not estimate?" AI answers tend to be generic and agreeable, so tell it to disagree and check the numbers yourself.
- **Take-homes and pair rounds.** Read the AI policy first. Where it is allowed, expect to explain every line.
- **Resume.** Ask the AI to act as a recruiter, then a hiring manager, against a specific job description. Have it rewrite bullets as action, what you did, scale and result, with `[METRIC]` placeholders where you must supply a true number. Never accept an invented employer, title, number or skill.
- **Company research.** AI with web access can summarise a company's product, news and engineering blog. Treat the output as leads and verify them on the company's own pages. Then prepare three questions for them.

### Integrity rules

- **Live interviews and online assessments.** Unless the employer explicitly allows AI for that round, do not use AI tools, hidden assistants, real-time transcription helpers or a second person. Many employers prohibit it, detect it, and withdraw offers. Some now run AI-enabled rounds where an assistant is expected; follow that company's written rules exactly, and ask the recruiter if unsure. As of December 2026 these rules are changing quickly.
- **Take-homes.** Follow the written policy and disclose how you used AI if it is allowed.
- **Confidentiality.** Do not paste your current employer's confidential code into a chat to practise ([[ai-safety-privacy-users]]).
- **The practical reason.** Even if undetected, you will be asked to do real work on the job, and the interview exists to predict that.

### How you will use this

- Daily reps: AI text chat for coding drills and behavioural drafts, scored with a rubric.
- Delivery practice: voice mode, to hear your pacing and your STAR flow.
- Calibration: peer mocks and, before the final loop, a paid mock with a senior engineer. Use AI for volume and humans for realism.
- A sample week: 2 coding problems alone then AI review (day 1), one system design with a poke-holes round (day 2), four STAR stories from real projects (day 3), then a resume pass, a full human mock and a review of your weakest rubric rows.
- Red flags: you read the solution before trying, the feedback is all praise, or you are memorising AI-written scripts.

## Core idea

### The preparation loop

Interview skill is built by **deliberate practice**: attempt, get specific feedback, fix the weakest part, repeat. AI shortens the feedback step from days (waiting for a friend) to seconds. The danger is the opposite failure: asking for the answer first, feeling that you understood it, and learning nothing. Understanding an explanation is not the same as being able to produce a solution under time pressure. Always attempt before you look.

```mermaid
flowchart LR
  A["Attempt alone, timed"] --> B["AI feedback with a rubric"]
  B --> C["Note the weakest area"]
  C --> D["Targeted drill without AI"]
  D --> E["Repeat with a new problem"]
  E --> A
```

### Interview types and how to practise each

#### 1. Coding (data structures and algorithms)

**What the interviewer tests.** Problem decomposition, correct code, complexity analysis, testing, communication. Patterns are in [[dsa/dsa-interview-patterns]] and [[dsa/problem-solving-approach]].

**AI-assisted practice.**

- *Hint ladder.* Tell the AI: "Never give me the solution. Give hint level 1 (pattern name only), then level 2 (key idea) only if I ask." This keeps you thinking.
- *Mock interviewer.* "Act as a Google-style interviewer. Give me one medium problem, answer my clarifying questions, and say nothing about the solution. After I submit code, ask me to analyse complexity and find a bug with a test case."
- *Code review of your solution.* Paste your accepted solution and ask for edge cases you missed and a cleaner version, then compare.
- *Variations.* "Give me the same pattern with a twist" to avoid memorising one problem.

#### 2. System design

**What the interviewer tests.** Requirements, estimation, API and data model, high-level design, deep dives, trade-offs. See [[system-design/system-design-interview]] and [[system-design/back-of-envelope-estimation]].

**AI-assisted practice.** Talk through a design out loud or in writing, then ask the AI to play a skeptical staff engineer: "Poke holes: what breaks at 10x load? what is your single point of failure? what did I not estimate?" Ask it to grade against a rubric (below). Be aware that AI answers tend to be generic and agreeable, so ask it to disagree, and verify numbers yourself.

#### 3. Behavioural

**What the interviewer tests.** Evidence of ownership, collaboration, conflict handling, learning from failure. Frame answers with **STAR** (Situation, Task, Action, Result). See [[software-engineering/behavioral-interviews]].

**AI-assisted practice.** List your real projects, then ask the AI to question you as an interviewer would, follow up with "why" and "what would you do differently", and critique your answer for vagueness, missing metrics and "we" instead of "I". Do not let the AI invent stories. Every example must be true and yours; interviewers dig, and fabricated detail collapses.

#### 4. Take-home assignments and pair-programming rounds

Read the instructions for AI policy first. Where AI is allowed, expect to be asked to explain every line; where it is not, do not use it. In both cases, be ready to defend your choices.

#### 5. Domain and role-specific rounds

Frontend, backend, data, ML and DevOps loops each have their own question banks (for example [[javascript/js-interview-questions]], [[dbms/dbms-interview-questions]], [[operating-systems/os-interview-questions|OS interview questions]]). Ask the AI to generate questions from the topic list in a job description, then answer them cold.

#### 6. Recruiter screen and HR/negotiation

Practise a 60-second introduction, salary expectation answers, and "why this company". For negotiation tactics see [[career/career-strategy-negotiation]].

### Comparison of mock-interview methods

| Method | Realism | Feedback quality | Cost | Best for |
| --- | --- | --- | --- | --- |
| AI chat (text) | Low to medium | Fast, rubric-able, can be too kind | Free to low | Daily reps, behavioural drafts |
| AI voice mode | Medium | Good for delivery, pacing | Low | Speaking out loud, STAR flow |
| Peer mock interviews | High | Human nuance | Free | Pressure, system design |
| Paid human mock (senior engineers) | Highest | Calibrated to real bars | Paid | Final polish before onsite |
| Timed platform practice | Medium | Test cases pass or fail | Free to paid | Coding speed |

Use several: AI for volume, humans for calibration.

### Feedback rubrics

AI feedback is only useful if it is specific. Give it a rubric and ask for a score per row with evidence from your answer.

| Dimension | Coding | System design | Behavioural |
| --- | --- | --- | --- |
| Problem understanding | Asked clarifying questions, restated | Gathered functional and non-functional requirements | Chose a relevant story |
| Approach | Considered brute force, then optimised | Sketched components, justified choices | Clear Situation and Task |
| Execution | Correct, readable code | Data model, API, scaling | Specific personal Actions |
| Verification | Tested edge cases, complexity | Failure modes, bottlenecks | Measurable Result and learning |
| Communication | Thought aloud, structured | Drove the conversation, trade-offs | Concise, 2 to 3 minutes |

### Resume review

Ask the AI to act as a recruiter and then as a hiring manager, with a specific job description. Useful prompts:

- "Rewrite each bullet in the form: action verb, what you did, scale, measurable result. Do not invent numbers; mark places where I must supply one with [METRIC]."
- "List the keywords in this job description missing from my resume, and tell me which I can honestly claim."
- "Which two bullets are weakest and why?"

Keep it one page for early career, truthful, and consistent with your LinkedIn and GitHub. Many companies use applicant tracking systems (ATS), which parse resumes into fields: use a plain layout, standard headings, and text rather than images. More in [[software-engineering/resume-and-job-search]].

### Company and role research

AI with web access can summarise a company's product, recent news, engineering blog posts, tech stack hints from job posts, and likely interview format from public write-ups. Treat the output as a lead list and verify against primary sources (the company's own site and engineering blog). Then prepare three questions for them, grounded in what you actually read. The Claude Academy lesson "AI in career planning" suggests using AI to explore roles, salary progressions and day-to-day realities, and to ask you reflective questions rather than only supplying answers.

### Integrity rules

- **Live interviews.** Unless the interviewer or employer says AI is allowed, do not use AI tools, hidden assistants, real-time transcription helpers or a second person during a live interview or online assessment. Many employers explicitly prohibit it, detect it, and rescind offers or ban candidates. Some companies now run AI-enabled rounds where you are expected to use an assistant; follow that company's stated rules exactly and ask if unsure.
- **Take-homes.** Follow the written policy. If allowed, disclose how you used AI.
- **Resume and stories.** Never let AI fabricate employers, titles, metrics or skills.
- **Confidentiality.** Do not paste your current employer's confidential code or details into a chat to practise (see [[ai-safety-privacy-users]]).
- **Practical reason.** Even if undetected, you will be asked to do real work on the job, and the interview exists to predict that.

## Example

### Example 1: mock coding interview prompt

```text
You are a software engineering interviewer at a large tech company.
Rules:
- Give me ONE problem (medium difficulty, arrays or hashing).
- Do not reveal the approach or solution. Answer clarifying questions briefly.
- When I say "done", ask for time and space complexity, then give me two test cases
  to run mentally, one an edge case.
- Finally score me 1-5 on: understanding, approach, code correctness, testing, communication,
  each with one sentence of evidence from what I wrote.
Start now.
```

### Example 2: behavioural answer critique

```text
Here is my STAR answer to "Tell me about a time you disagreed with a teammate":
[paste your answer]

Critique it as a hiring manager. Check: is the Situation under 20 seconds, is my
personal action clear, is there a measurable result, does it show learning?
Do NOT rewrite it with new facts. Ask me questions where details are missing.
```

Expected: a list of gaps and questions such as "what was the measurable outcome of the compromise?". You supply the facts.

### Example 3: a one-week plan

```text
Day 1: 2 coding problems (arrays), solved alone, then AI review of edge cases
Day 2: 1 system design (URL shortener), 35 minutes, AI poke-holes round
Day 3: write 4 STAR stories from real projects, AI questions each
Day 4: 2 coding problems (graphs), hint ladder only
Day 5: resume pass against one job description, then company research notes
Day 6: full mock loop with a human peer
Day 7: review weak areas from the rubric scores, rest
```

## Pitfalls

- Reading solutions before attempting: it creates false confidence.
- Accepting flattering feedback. Ask the AI to be harsh and to score against a rubric with evidence.
- Memorising AI-written answers; interviewers follow up and the script breaks.
- Fabricated resume claims or stories that the AI "improved" into untruths.
- Relying on AI to produce correct complexity analysis or code without running it; models make subtle mistakes. Run the code.
- Using AI in a live round against the rules. The consequences can be permanent.
- Only practising with AI. Real interviews involve pressure, interruptions and another human.
- Over-researching the company and under-practising the technical content.

> **Note:** Rules about AI in hiring are changing quickly (some employers prohibit it, some require it in specific rounds). As of December 2026, always check the recruiter's written instructions for each round rather than assuming.

## Revision questions

<details>
<summary>How can you use AI to practise coding interviews without it giving away the answer?</summary>

Instruct it to act as an interviewer and use a hint ladder: no solution, pattern names only on request, then progressively more detail. Attempt the problem alone first, time yourself, and only then ask for a review of edge cases, complexity and alternative approaches.

</details>

<details>
<summary>What is the STAR format and how would AI help you improve a STAR answer?</summary>

Situation, Task, Action, Result. AI can find vague spots, missing metrics, excess "we" and rambling, and ask follow-up questions an interviewer would. It should not invent facts; you supply true details.

</details>

<details>
<summary>Is it acceptable to use an AI assistant during a live technical interview?</summary>

Only if the employer explicitly allows it for that round. Otherwise it is cheating: it can lead to disqualification or a rescinded offer, and it undermines the purpose of the interview. When uncertain, ask the recruiter.

</details>

<details>
<summary>How do you use AI on your resume without misrepresenting yourself?</summary>

Provide true raw facts, ask for clearer phrasing and keyword gaps, mark missing metrics with placeholders you fill honestly, and verify every line is something you can explain in depth. Reject any invented employer, number or skill.

</details>

<details>
<summary>Why combine AI mocks with human mocks?</summary>

AI provides volume and instant rubric feedback but is agreeable and unrealistic about pressure. Humans calibrate the bar, interrupt, probe and simulate stress. Use AI for repetition and humans for realism before the real loop.

</details>

## Related

- [[software-engineering/swe-interview-prep]] for the overall interview plan
- [[software-engineering/behavioral-interviews]] for STAR and story banks
- [[software-engineering/resume-and-job-search]] for resume and search strategy
- [[dsa/dsa-interview-patterns]] for coding patterns to drill
- [[system-design/system-design-interview]] for the design interview framework
- [[career/career-strategy-negotiation]] for offers and negotiation
- [[career/ai-and-the-job-market]] for where the market is heading
- [[ai-safety-privacy-users]] for confidentiality while practising
