---
title: "The SWE interview process and prep plan"
summary: "How software engineering hiring loops work (recruiter screen, online assessment, DSA, system design, LLD, behavioural, take-home), what each round tests, a 12-week plan, how to practise, and how to handle AI-era changes."
parent: null
order: 140
level: beginner
tags: [interview, career, planning, dsa]
updated: 2026-12-09
sources:
  - https://www.techinterviewhandbook.org/
  - https://leetcode.com/explore/
  - https://github.com/donnemartin/system-design-primer
  - https://www.levels.fyi/
  - https://dataintensive.net/
---

## TL;DR

A software engineering hiring loop is a funnel: resume screen, recruiter call, usually an online assessment or phone screen, then an "onsite" (often virtual) of 3 to 6 rounds covering **data structures and algorithms (DSA)**, **system design**, sometimes **low-level design (LLD)** and **behavioural** questions. Interviews test a narrow, learnable set of skills, so a structured plan (roughly 12 weeks of consistent practice, with mock interviews) beats random problem grinding.

## Explained simply

### The problem, before any jargon

You have decent skills, but you walk into a software interview and freeze on a puzzle you have never seen, in front of a stranger, with a timer running. The interview is not a normal day of work. It is a short, artificial test that checks a narrow set of things, and the good news is that those things are learnable. Most people who fail were not unskilled. They were unfamiliar with the format, did not rehearse out loud, or never learned what the interviewer was scoring.

This topic explains the format and a plan for preparing for it. It treats an interview like an exam with a published syllabus, not like a mystery.

### The picture to keep in your head

Think of preparing for a race.

- **Base fitness** is the fundamentals: one programming language you know well, how to measure the speed of code (complexity), arrays, strings and hash maps.
- **Specific workouts** are the **patterns**. Coding questions repeat about 15 shapes (two pointers, sliding window, binary search, trees, graphs, dynamic programming and so on). If you have seen the shape, a new problem feels familiar.
- **Race simulations** are **mock interviews**: a friend or a platform plays interviewer, with a timer, while you talk out loud. Skipping these is the most common reason capable people underperform, because pressure exposes habits that solo practice hides.

The race itself is a **hiring loop**, a funnel of stages: application or referral, resume screen, recruiter call, an online assessment or phone screen, then an "onsite" (often on video) of three to six rounds, then a debrief and, if all goes well, an offer. The whole process often takes 3 to 8 weeks (illustrative; it varies widely). The rounds have different jobs:

- **DSA (data structures and algorithms) round**: solve a coding problem in a shared editor.
- **System design (high-level design) round**: sketch the architecture of a large system and discuss trade-offs.
- **Low-level design (LLD) round**: design classes and interfaces and write working code.
- **Behavioural round**: tell short stories about conflict, failure, ownership and teamwork.
- **Online assessment (OA)**: auto-graded problems against hidden tests.

Where the analogy breaks: unlike a race, a single result is noisy. Interviewer style, problem choice and your mood that day all add randomness, so one rejection does not mean you are not good enough.

### Step by step: one coding round, narrated

Interviewers grade four things: **problem solving**, **communication**, **technical correctness** and **collaboration**. A silent, correct solution can score below a talkative, slightly flawed one with clear reasoning. So you follow the same routine every time: clarify, examples, brute force, optimise, code, test, analyse.

The problem: given an array of integers and a target, return the indices of two numbers that add up to the target. Here is the round on `[2, 7, 11, 15]` with target 9.

1. **Clarify.** Say it back: "Two numbers that sum to the target, return their indices." Ask: exactly one solution? Can an element be used twice? Is it sorted? Can it be empty?
2. **Example by hand.** 2 + 7 = 9, so the answer is indices 0 and 1.
3. **Brute force.** Check every pair. That is n times n comparisons, so O(n^2) time and O(1) extra space. Say it even though it is slow, because it shows you have a correct baseline.
4. **Find the bottleneck.** The inner loop is searching for "the partner of x", which is target minus x. Searching a list is slow. A hash map (a structure with near-instant lookup by key) can do it faster.
5. **Optimise by hand.** Walk the array once, keeping a map from value to index:

| Step | x | partner (9 - x) | map before | partner in map? | action |
| --- | --- | --- | --- | --- | --- |
| 1 | 2 | 7 | empty | no | store 2 at index 0 |
| 2 | 7 | 2 | {2: 0} | yes, index 0 | answer: [0, 1] |

6. **Code it**, with clear names.
7. **Test** with your own cases: no match, negative numbers, and `[3, 3]` with target 6. This last case reveals the classic bug: check the map before you insert the current number, or you may pair a number with itself.
8. **Analyse.** One pass, so O(n) time, and the map holds up to n entries, so O(n) space. You traded memory for speed.

### The 12-week plan, in plain words

Assume 10 to 15 hours a week. Weeks 1 to 2: language fluency, complexity, arrays, strings, hashing. Weeks 3 to 6: the core patterns, then trees and graphs. Weeks 7 to 8: dynamic programming and friends, and start reading about system design. Week 9: object-oriented design and LLD problems. Week 10: system design case studies, presented aloud. Week 11: behavioural stories and mocks. Week 12: full timed mock loops and rest. Start applying around week 8 to 10, not when you feel ready, because interviews are themselves practice and processes take weeks. Put dream companies after a few warm-up interviews.

### How to practise so it sticks

- Quality beats volume: 150 to 250 reviewed problems beat 600 skimmed ones. After each, write the pattern, the key insight and your mistake.
- Re-solve failed problems after about 3 days, 2 weeks and a month, without looking.
- Time yourself. If stuck for 20 to 30 minutes, read the hint, then redo it from scratch the next day.
- Practise in a plain editor, since some assessments have no autocomplete.

### How interviewers differ, and the AI question

Big tech leans on DSA and structured rubrics. Startups lean on practical coding, take-home projects and pairing. Service companies lean on fundamentals and aptitude tests. Junior loops weight DSA, while senior loops add system design and impact stories. As of late 2026, policies on AI tools in interviews are in flux: some companies ban them, others allow or even test their use. Fundamentals are still tested, often with deeper follow-ups. Use AI as a tutor that quizzes you, but solve problems yourself first.

### How you will use this

- Pick one language and one weekly schedule, and stick to a daily hour rather than rare marathons.
- Keep a log: problem, pattern, mistake, redo dates.
- Do at least two mock interviews before your first real one.
- Prepare 8 to 10 behavioural stories and a short intro about yourself.
- Before every call, test your camera, internet and editor.

## Core idea

### The stages of a hiring process

```mermaid
flowchart LR
  A["Application or referral"] --> B["Resume screen"]
  B --> C["Recruiter call"]
  C --> D["Online assessment or phone screen"]
  D --> E["Loop: 3 to 6 rounds"]
  E --> F["Debrief and hiring committee"]
  F --> G["Offer and negotiation"]
```

Typical durations (illustrative; they vary widely): recruiter reply in days to weeks, the whole process 3 to 8 weeks, and offers usually have a decision deadline of about a week. Big companies often have **team matching** after passing the loop, which can add weeks.

### Every round type, what it tests and how to prepare

| Round | Duration | What it tests | How to prepare |
| --- | --- | --- | --- |
| Recruiter screen | 20-30 min | Motivation, background, salary expectations, work authorisation, timeline | A 60-second pitch, why this company, honest range research |
| Online assessment (OA) | 60-120 min | 2-3 DSA problems auto-graded on hidden tests; sometimes MCQs, debugging or SQL | Timed practice; handle edge cases; partial credit counts |
| Phone / technical screen | 45-60 min | One or two DSA problems in a shared editor, talking aloud | Mock interviews, think-aloud habit |
| DSA / coding onsite | 45-60 min each (2-3 rounds) | Problem solving, pattern recognition, clean code, complexity analysis, testing | Pattern-based practice (see [[dsa/dsa-interview-patterns]]) |
| System design (HLD) | 45-60 min | Requirements, estimation, architecture, trade-offs, scaling, failure handling | [[system-design/system-design-interview]] and case studies |
| Low-level design (LLD / OOD) | 45-60 min | Classes, interfaces, patterns, extensibility, working code | [[low-level-design]] and the LLD case studies |
| Behavioural / hiring manager | 30-60 min | Ownership, conflict, collaboration, failure, leadership, culture fit | [[behavioral-interviews]] story bank |
| Domain deep dive | 45-60 min | Frontend, backend, mobile, data, ML, or devops specifics | Your roadmap for that area (React, backend, databases) |
| Take-home project | 2-8 hours | Code quality, tests, README, scoping decisions | Keep it small, document trade-offs, add tests |
| Pair programming / practical | 60-90 min | Working in a real codebase, debugging, collaborating | Practise reading unfamiliar code, using debuggers and tests |
| Bar raiser / cross-team | 45-60 min | Independent high-bar check (Amazon-style) | Strong stories plus solid fundamentals |

### How companies differ

| Company type | Emphasis | Notes |
| --- | --- | --- |
| Large tech (FAANG-style) | DSA heavy, system design from mid-level up, structured behavioural | Standardised rubrics; hiring committees; leetcode-style OAs |
| Startups | Practical coding, product sense, speed, culture fit | Often a take-home or pair session; less DSA |
| Service / outsourcing companies | Aptitude tests, fundamentals (OOP, DBMS, OS, SQL), basic DSA | Mass-hiring pipelines; campus drives |
| Product mid-size | Mix of DSA (easy-medium), domain depth, design | Varies by team |
| Quant / trading | Probability, maths puzzles, low-latency C++ or Python | Very different prep |

Levels matter: junior and new-grad loops weight DSA and fundamentals; senior loops add system design, scoping, mentoring and cross-team impact stories.

### What interviewers actually score

Most rubrics grade the same four things:

1. **Problem solving**: did you clarify the problem, find a working approach, then improve it?
2. **Communication**: did you think aloud, state assumptions and take hints well?
3. **Technical correctness**: working code, right complexity, handled edge cases, tested with examples.
4. **Collaboration and signals of seniority**: trade-off discussion, humility, curiosity.

Knowing the answer is not enough; a silent correct solution can score lower than a talkative, slightly flawed one with great reasoning.

### The solving framework for coding rounds

Use the same routine every time (see [[dsa/problem-solving-approach]]):

1. **Clarify**: input size, ranges, duplicates, sorted or not, empty input, what to return.
2. **Examples**: work one normal and one edge example by hand.
3. **Brute force**: state it and its complexity, even if slow.
4. **Optimise**: identify the bottleneck; apply a pattern (hash map, two pointers, sliding window, heap, DP, BFS and so on).
5. **Code**: clean names, small helpers.
6. **Test**: dry-run your own examples; check empty, single element, duplicates, large values.
7. **Analyse**: time and space complexity.

### The 12-week plan

This assumes about 10-15 hours a week. Shorten fundamentals if you already know them; do not skip mocks.

| Weeks | Focus | Output |
| --- | --- | --- |
| 1-2 | Language fluency, complexity, arrays, strings, hashing | 25-30 easy-medium problems, one language chosen |
| 3-4 | Two pointers, sliding window, prefix sums, binary search, linked lists, stacks and queues | 30 problems, a notes file of templates |
| 5-6 | Trees, BST, heaps, graphs (BFS/DFS), recursion and backtracking | 30 problems |
| 7-8 | Dynamic programming, greedy, intervals, tries, union-find; start system design reading | 30 problems; 2 system design write-ups |
| 9 | OOP, SOLID, patterns, LLD problems (parking lot, elevator) | 3 LLD designs coded |
| 10 | System design case studies (URL shortener, rate limiter, chat, news feed) | 4 designs presented aloud |
| 11 | Behavioural story bank, resume tuning, company research, mock interviews | 8-10 STAR stories; 2+ mocks |
| 12 | Mixed timed practice, weak-area revision, rest before interviews | 3-4 full mock loops |

Start applying around week 8-10, not after you feel "ready"; interview experience is itself practice, and processes take weeks. Order your applications so that dream companies come after a few warm-up interviews.

### How to practise effectively

- **Pattern over volume**: 150-250 well-reviewed problems beat 600 skimmed ones. After each problem, write the pattern, the key insight and the mistake you made.
- **Spaced repetition**: re-solve problems you failed after 3 days, 2 weeks and a month without looking.
- **Timed sessions**: easy 15 min, medium 25-30 min, hard 45 min. If stuck for 20-30 minutes, read the hint or editorial, then re-solve from scratch the next day.
- **Think aloud**: practise explaining as you code; record yourself or use a friend.
- **Mock interviews**: with peers or platforms; real pressure exposes habits that solo practice hides.
- **Code in the real environment**: the OA editor may have no autocomplete; practise in a plain editor.
- **Write system designs on paper** with the structure: requirements, estimation, API, data model, diagram, deep dives, trade-offs.

### Resources

| Resource | Use |
| --- | --- |
| LeetCode, HackerRank, Codeforces (for speed), AtCoder | Problem banks and contests |
| Curated lists (Blind 75, NeetCode 150, Grind 75) | A bounded problem set organised by pattern |
| Tech Interview Handbook | Free guides on process, resume, negotiation |
| System Design Primer (GitHub) | Free primer with diagrams |
| "Designing Data-Intensive Applications" (Kleppmann) | Deep system design foundation |
| "Cracking the Coding Interview", "Elements of Programming Interviews" | Classic problem books |
| Levels.fyi, Glassdoor, Blind | Compensation data and interview experience reports (treat anecdotes sceptically) |
| This site's roadmaps: [[dsa/dsa-interview-patterns]], [[system-design/system-design-interview]], [[low-level-design]] | Structured notes |

### Interviewing in the AI era

As of late 2026 AI coding assistants are everywhere in day-to-day work, and hiring practices are in flux. Some companies explicitly ban AI during interviews and have returned to in-person rounds to limit cheating; others allow or even test the use of AI tools in the interview (for example a pair-programming round where you may use an assistant and are judged on how you direct, verify and debug its output). Policies differ by company and change often, so ask the recruiter what is allowed, and never use undisclosed AI help in a round that forbids it: it is detectable, it is grounds for rejection or rescinded offers, and it leaves you unable to defend your own answer in follow-up questions.

What this means for preparation:

- Fundamentals still get tested, often with deeper follow-ups ("why that data structure", "what breaks at 10x scale").
- Expect more weight on reading and debugging code, reviewing a diff, and system design, where judgement matters.
- Practise with AI as a **tutor**: ask it to quiz you, critique your explanation, or generate mock behavioural follow-ups, but solve first yourself. See [[ai-productivity/ai-interview-prep]].
- Be ready to talk about how you use AI at work responsibly (verification, privacy, review).

## Example

### A weekly schedule (10-15 hours)

```
Mon  60 min  2 problems, new pattern (read pattern notes first)
Tue  60 min  2 problems, same pattern, one medium
Wed  45 min  System design reading or one design on paper
Thu  60 min  Revisit 2 failed problems from last week (no hints)
Fri  45 min  Behavioural: write or refine one STAR story aloud
Sat  120 min One mock interview (45 min) + 30 min review + 45 min weak topic
Sun  rest or 30 min light review of the template notes
```

### A tracking template for each problem

```markdown
## Two Sum (LeetCode 1) - Easy - 2026-12-08
Pattern: hash map (complement lookup)
Brute force: O(n^2) nested loops
Optimal: O(n) time, O(n) space, one pass storing value -> index
Mistake: used the same element twice; check the map BEFORE inserting
Redo on: 2026-12-11, 2026-12-22, 2027-01-08
```

### The think-aloud script for a coding round

```
"Let me restate: given an array of integers and a target, return indices of two numbers
that sum to target. Can I assume exactly one solution? Can elements repeat? Is the array sorted?"
"Brute force is checking every pair, O(n^2) time, O(1) space."
"We can trade space for time: store each number's index in a hash map and look up
target - x. That is O(n) time, O(n) space. I'll code that."
[code]
"Dry run on [2,7,11,15], target 9: ... Edge cases: no match, negatives, duplicates like [3,3] target 6."
```

### Reading an online assessment well

OA platforms usually grade by hidden tests. Practical rules: read constraints first (n up to 10^5 means you need about O(n log n)); handle empty input; avoid slow input methods (use fast I/O); submit a correct brute force early to bank partial credit, then optimise; keep a few minutes to test.

## Pitfalls

- **Grinding without reviewing**. Solving 500 problems with no notes leads to forgetting. Log pattern and mistake per problem and revisit.
- **Jumping to code**. Start by clarifying and stating the approach; interviewers cannot give hints about an idea they have not heard.
- **Going silent when stuck**. Narrate what you tried and ask a focused question; hints are normal and not an automatic fail.
- **Skipping system design and behavioural prep** until the last week. They are often decisive for mid-level and above.
- **Over-fitting to one company's list**. Learn patterns; companies reuse patterns, not exact problems.
- **Not practising in the interview language**. Pick one language (Python, Java, C++, JavaScript or Go) and know its standard library for heaps, deques, sorting with keys and hash maps.
- **Ignoring rest and consistency**. Daily one hour for 12 weeks beats three days of 12 hours; burnout before the interview is common.
- **Underestimating logistics**. Test your camera, internet, editor and platform before the call; have water and a backup plan.
- **Giving false claims on a resume** (technologies you cannot discuss). Interviewers probe everything listed.

> **Note:** A rejection after one round rarely means you are not good enough; loops have noise from interviewer style, problem choice and your mood that day. Keep applying, treat each interview as data, and write down every question you were asked afterwards.

## Revision questions

<details>
<summary>Walk me through the stages of a typical software engineering hiring loop.</summary>

Application or referral, resume screen, recruiter call, online assessment or phone screen, an onsite or virtual loop (DSA rounds, system design for mid-level and up, LLD sometimes, behavioural or hiring manager), a debrief or hiring committee, then offer and negotiation. Large companies often add team matching after the loop.

</details>

<details>
<summary>What is your process when given an unfamiliar coding problem in an interview?</summary>

Clarify constraints and edge cases, work a concrete example, state a brute force with its complexity, find the bottleneck and apply a pattern to optimise, code it with clean structure, dry-run tests including edge cases, then state time and space complexity. Throughout, think aloud and ask for hints rather than going silent.

</details>

<details>
<summary>How would you structure 12 weeks of preparation if you had 10 hours a week?</summary>

Weeks 1-2 language and basic structures, 3-8 pattern-by-pattern DSA with spaced review, starting system design reading around week 7-8, week 9 LLD, week 10 system design case studies, week 11 behavioural stories and resume, week 12 mixed mock loops. Start applying around week 8-10 and run at least a few mock interviews.

</details>

<details>
<summary>What do interviewers evaluate besides getting the correct answer?</summary>

Clarifying questions, communication of reasoning, ability to take and use hints, code quality, testing habits, complexity analysis and trade-off discussion. Many rubrics score these separately, so a correct but silent or sloppy solution can score lower than an almost-complete, well-reasoned one.

</details>

<details>
<summary>How should you approach AI tools while preparing for and during interviews?</summary>

Use AI to learn, quiz yourself and critique explanations, but attempt problems yourself first. In the interview, follow the stated policy: do not use hidden AI help where it is forbidden, and where it is allowed show how you prompt, verify and debug output. Fundamentals are still probed through follow-up questions.

</details>

<details>
<summary>You are stuck 20 minutes into a medium problem during practice. What do you do?</summary>

Write down what you know and which patterns you have ruled out, then take a hint (a topic tag or the first line of the editorial) rather than the full solution. Implement it yourself, then re-solve from scratch a few days later and record the pattern and your mistake.

</details>

## Related

- [[behavioral-interviews]] for the STAR method and story bank
- [[resume-and-job-search]] for resume, portfolio and application strategy
- [[dsa/problem-solving-approach]] for the coding round routine
- [[dsa/dsa-interview-patterns]] for pattern-based practice
- [[system-design/system-design-interview]] for the system design round framework
- [[low-level-design]] for the OOD round
- [[ai-productivity/ai-interview-prep]] for using AI to prepare
- [[career/ai-and-the-job-market]] for how AI is changing hiring and skills
