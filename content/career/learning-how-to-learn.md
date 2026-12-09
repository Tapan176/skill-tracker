---
title: "Learning how to learn"
summary: "Evidence-based ways to learn technical skills faster and retain them: deliberate practice, retrieval, spaced repetition, interleaving, projects over tutorials, T-shaped skills, and staying current without burnout."
parent: null
order: 40
level: beginner
tags: [career, learning, productivity]
updated: 2026-12-09
sources:
  - https://journals.sagepub.com/doi/10.1177/1529100612453266
  - https://journals.sagepub.com/doi/10.1111/j.1467-9280.2006.01693.x
  - https://docs.ankiweb.net/background.html
  - https://www.apa.org/pubs/journals/features/rev-1003363.pdf
---

## TL;DR

The skill that outlasts every framework is the ability to learn new things quickly and keep them. The research is consistent: you learn more from **testing yourself** than re-reading, more from **spacing** practice than cramming, and more from **building** things slightly beyond your ability than from watching tutorials. Add a small, regular learning budget and a deliberate choice of what to ignore, and you can stay current without burning out.

## Explained simply

### The problem, before any jargon

Technology changes constantly: frameworks, tools and now AI assistants. The one skill that keeps paying off is learning new things quickly and keeping them. The trouble is that the study habits most people use feel productive but work poorly. Re-reading a chapter, highlighting lines and watching a tutorial all feel smooth, so you believe you are learning. A week later you cannot reproduce any of it.

AI makes this worse. It can explain almost anything on demand, so the feeling of understanding is now very cheap. Reading a clear explanation or accepting generated code feels like learning, but it leaves nothing you can use in an interview or an outage. This is the **illusion of competence**. The durable advantage is knowing things well enough to judge AI output, and that needs real memory and real skill.

Research is fairly clear on what works better. In a 2013 review (Dunlosky and colleagues), **practice testing** and **spacing** practice over time were rated high utility, while highlighting, re-reading and summarising were rated low. In a 2006 experiment (Roediger and Karpicke), students who took a recall test remembered more a week later than students who re-read the text, even though the re-readers felt more confident.

### The picture to keep in your head

Think of memory as a path through tall grass.

- **Reading about the path** is looking at a photo of it. You recognise it, but you cannot walk it.
- **Walking it from memory** wears the grass down. This is **retrieval practice**: pulling information out instead of putting it in.
- **Walking it again just as you are starting to forget the way** wears it in deeper than walking it ten times in one afternoon. This is **spacing**.
- **Building a project** is walking through a real forest where nobody has cut a path for you. It forces you to choose the route, not follow a guide.

One more idea fits the picture: learning feels worst when it is working. Effortful recall is uncomfortable, while smooth, fluent study is often not producing much learning. The analogy breaks in that grass only wears down, while memory also needs sleep to consolidate, so rest is part of the process.

### Step by step: learning one fact so it sticks

Take something concrete you want to remember: what `EXPLAIN ANALYZE` adds over `EXPLAIN` in a database.

1. **First exposure (day 0).** Read one good explanation. Do not re-read it. Close the page.
2. **Make a card.** One idea per card, phrased as a question: front "What does `EXPLAIN ANALYZE` add over `EXPLAIN`?", back "It actually runs the query and reports real timings and row counts, not just the plan." Bad cards are pasted paragraphs.
3. **Test yourself right away.** Without looking, write the answer on paper. Check it. You will probably get part wrong. That is the point: the gap tells you what to study.
4. **Space the reviews.** The **forgetting curve** says memory fades roughly exponentially unless reinforced. So you review at growing gaps. A typical pattern: day 1, day 3, day 7, day 21. A **spaced repetition system (SRS)** such as Anki schedules these for you.
5. **Run the schedule.**

| Review | Day | What you do | If you forgot |
| --- | --- | --- | --- |
| 1 | 1 | Answer the card from memory | Restart the gaps, relearn |
| 2 | 3 | Answer again | Reset to a shorter gap |
| 3 | 7 | Answer again | Reset to a shorter gap |
| 4 | 21 | Answer again | Reset to a shorter gap |

6. **Use it for real.** Within a week, run `EXPLAIN ANALYZE` on one of your own slow queries. Using a fact in a project makes it far more durable than reviewing it alone.

Total time on this fact across three weeks is perhaps ten minutes, spread over five short moments. Compare that with one hour of re-reading that is mostly gone in a week.

### Practice that builds skill, not just facts

- **Interleaving:** mix different problem types in one session instead of ten of the same. It feels harder and gives worse scores during practice, but better transfer later. For algorithms, mix arrays, graphs and dynamic programming in one session.
- **Deliberate practice:** practice with a narrow target slightly beyond your level, fast feedback and reflection. "Learn databases" is too broad. "Rewrite my slowest query three ways and measure each" is deliberate. If you succeed every time, it is too easy. Aim to fail roughly 20 to 30% of the time.
- **The Feynman technique:** explain the idea in plain words to an imaginary beginner. Wherever you stall or reach for jargon you cannot define, you have found a gap. Writing it up doubles as portfolio material.
- **Projects over tutorials:** **tutorial hell** is finishing tutorial after tutorial without being able to build anything alone. Tutorials remove the hardest parts, such as choosing the problem and debugging unknown errors. A workable loop: learn just enough, build a small project that needs it, read the official docs and others' code to fix mistakes, then write down what you would do differently.

### Staying current without burning out

You cannot follow everything, so use a budget and a filter. Budget: schedule 3 to 5 hours a week, because consistency beats weekend marathons. Filter by durability: fundamentals (networking, databases, operating systems, algorithms) last for decades, frameworks for years, tools for months. A rough split is 60% fundamentals, 30% your main stack and 10% new things. For a hyped new tool, read one good summary, try it for an hour, and decide later. Learn by **pull** (pick a problem at work and learn what it needs) rather than by **push** (reading every newsletter).

A **T-shaped** engineer has one deep area (the vertical bar) and broad working knowledge across neighbouring areas (the horizontal bar). With AI, breadth is cheaper to get, so depth is the scarce part. See [[domain-expertise]].

### How you will use this

- Before opening a topic's answer, try to answer the revision question from memory.
- Turn each new idea into one small card, and review on a schedule instead of cramming.
- Replace one tutorial with one small project that needs the same skill.
- When AI explains something, close the chat and write the explanation yourself. If you cannot, you did not learn it yet.
- Keep a weekly learning slot in your calendar, and treat sleep as part of studying.

## Core idea

### Why this matters more with AI

AI can explain almost anything on demand, which makes the feeling of understanding cheap. The danger is **the illusion of competence**: reading a clear explanation, or accepting generated code, feels like learning but leaves nothing you can reproduce under pressure (an interview, an outage). The durable advantage is knowing things well enough to judge AI output, which means you must still build real memory and skill. See [[ai-productivity/reviewing-ai-code]] and [[ai-productivity/ai-for-learning]] for the tool side.

### The techniques that have strong evidence

Dunlosky and colleagues (2013, *Psychological Science in the Public Interest*) reviewed ten common study techniques. Practice testing and distributed practice were rated high utility; highlighting, re-reading and summarising were rated low.

#### Retrieval practice

**Retrieval practice** means pulling information out of memory instead of putting it in. Roediger and Karpicke (2006) showed that students who took a recall test retained more a week later than students who re-read the text, even though re-readers felt more confident.

In engineering terms: close the docs and write the function from scratch; explain a concept on a blank page; answer the revision questions in a topic before opening the answer.

#### Spaced repetition

**Spacing** distributes reviews over increasing intervals (1 day, 3 days, 1 week, 3 weeks...). The **forgetting curve** says memory decays roughly exponentially unless reinforced; each successful recall at the edge of forgetting makes the memory last longer. **Spaced repetition systems (SRS)** such as Anki schedule the reviews for you.

Good SRS cards for software: one fact or one idea per card, phrased as a question ("What does Postgres `EXPLAIN ANALYZE` add over `EXPLAIN`?"), plus "write this snippet" cards for syntax you keep forgetting. Bad cards: pasted paragraphs.

#### Interleaving and varied practice

**Interleaving** mixes different problem types in one session instead of doing ten of the same. It feels harder and produces worse practice-session scores but better transfer. For algorithm practice, mix arrays, graphs and DP in a session rather than a week of only trees. Pair it with [[dsa/dsa-interview-patterns]].

#### Deliberate practice

**Deliberate practice** (Ericsson) is practice with a specific goal slightly beyond your current level, immediate feedback, and focused repetition of weak spots. Writing 100 more CRUD endpoints is not deliberate practice. Rewriting your slowest query three ways and measuring each is.

Ingredients:

1. A narrow target skill ("explain a query plan", not "learn databases").
2. Difficulty at the edge, where you fail about 20-30% of the time.
3. Fast feedback: tests, a mentor's review, a benchmark, a linter.
4. Reflection: what did I get wrong, why, what is the next rep?

#### Elaboration and the Feynman technique

Explain the concept simply, in your own words, to an imaginary beginner. Wherever you stall or use jargon you cannot define, you have found a gap. Writing it up (see [[personal-brand-open-source]]) doubles as portfolio material.

### Projects over tutorials

**Tutorial hell** is finishing tutorial after tutorial without being able to build anything alone. Tutorials remove the hardest parts: choosing the problem, designing the structure, debugging unknown errors. A project forces those.

A workable loop: learn just enough (one tutorial or doc chapter), then build a small project of your own that needs it, then read the official docs and others' code to fix what you got wrong, then write down what you would do differently.

### T-shaped skills

A **T-shaped** engineer has one area of deep expertise (the vertical bar) and broad working knowledge across neighbouring areas (the horizontal bar). A **comb-shaped** or "pi-shaped" engineer has two or more deep areas. Depth gives you credibility and pricing power; breadth lets you collaborate and see problems cross-boundary. With AI, breadth gets cheaper to acquire, so depth is the scarce part. Choose depth deliberately; see [[domain-expertise]].

```mermaid
flowchart LR
  A["Wide: web, cloud, data, security basics"] --> B["Deep: one area, e.g. distributed systems"]
  B --> C["Second depth or domain: e.g. payments"]
```

### Staying current without burnout

You cannot follow everything. Use a **learning budget** and a **filter**.

- Budget: for example 3-5 hours a week, scheduled, not "whenever". Consistency beats weekend marathons.
- Filter by durability: fundamentals (networking, databases, OS, algorithms, design) change over decades; frameworks over years; tools over months. Weight your time accordingly, roughly 60% fundamentals, 30% your main stack, 10% new things.
- Wait for the second wave: for a hyped new tool, read one good summary, try it in a one-hour spike, and decide later. Most do not matter.
- Use a pull model: pick a problem at work and learn what it needs, rather than a push model of reading every newsletter.
- Rest is part of the process. Sleep consolidates memory; chronic overload reduces retention.

### Comparison of techniques

| Technique | What you do | Strength | Cost | Best for |
| --- | --- | --- | --- | --- |
| Re-reading/highlighting | Passive review | Low | Low effort, feels good | First exposure only |
| Retrieval practice | Recall without looking | High | Effortful | Concepts, APIs, interview answers |
| Spaced repetition | Scheduled recall | High | Setup and daily habit | Facts, syntax, definitions |
| Interleaving | Mixed problem types | Medium-high | Feels slower | Problem-solving, DSA |
| Deliberate practice | Targeted reps with feedback | High | Needs good feedback | Skills (debugging, design) |
| Projects | Build something real | High for integration | Time | Putting skills together |
| Teaching/writing | Explain to others | High | Time | Understanding and visibility |

## Example

### Example 1: a weekly learning plan (4 hours)

```text
Mon  30 min  Anki reviews + add 5 new cards from last week's work
Tue  60 min  Project time: build the next small feature for the side project
Wed  30 min  Anki + read one section of the official docs for what you hit
Thu  60 min  Deliberate practice: 2 interleaved problems, timed, then review misses
Sat  60 min  Write a 300-word explanation of one thing you learned (publish or keep private)
```

### Example 2: turning a tutorial into learning

```text
1. Watch/read the tutorial section ONCE, no code-along.
2. Close it. Try to build the same thing from memory. Note where you got stuck.
3. Open the tutorial only for the stuck parts.
4. Change one requirement (new field, different data source) and build that.
5. Write 3 cards for what surprised you.
```

### Example 3: Anki card set for a topic (Redis expiry)

```text
Q: What does SET key val EX 60 do?          A: Sets the key with a 60-second TTL.
Q: Name two ways Redis removes expired keys. A: Lazily on access, and by periodic active sampling.
Q: Write: set a key only if it does not exist, with a 30 s TTL.  A: SET key val NX EX 30
```

## Pitfalls

- Confusing familiarity with mastery. If you cannot reproduce it cold, you have not learned it yet.
- Collecting resources instead of using them. A bookmarked course is not a skill.
- Making cards that are too long or contain several facts; you will memorise the card, not the idea.
- Practising only what you are already good at because it feels rewarding.
- Letting AI do the struggle. Ask for hints, a critique of your attempt, or a quiz; do not ask for the answer first. Productive struggle is where learning happens.
- Cramming before interviews only. Spaced preparation over 6-8 weeks beats a final-week blitz.
- Learning in isolation. Feedback from reviewers, mentors, or an open-source maintainer is the fastest correction mechanism.

> **Note:** The studies cited are mostly on students and general learners; effect sizes vary by material. Treat the techniques as strong defaults and adjust to what you observe in your own results.

## Revision questions

<details>
<summary>Why is re-reading notes a weak study strategy compared with practice testing?</summary>

Re-reading produces fluency, which feels like understanding but does not strengthen the ability to retrieve. Retrieval attempts, even failed ones, strengthen memory and expose gaps. Roediger and Karpicke (2006) found tested students recalled more a week later than re-readers despite feeling less confident.

</details>

<details>
<summary>What is spaced repetition and how would you apply it to learning a programming language?</summary>

Reviewing material at increasing intervals just as you begin to forget it. Use an SRS tool like Anki with one-idea cards (concepts, syntax you forget, "write this snippet" prompts), review daily for a few minutes, and add cards from real mistakes while coding.

</details>

<details>
<summary>What distinguishes deliberate practice from simply doing more of the work?</summary>

It targets a specific sub-skill just beyond current ability, includes immediate feedback, and repeats weak spots with reflection. Ten more routine tickets build speed on known tasks; deliberately practising debugging unfamiliar code with a reviewer's feedback builds a new capability.

</details>

<details>
<summary>What is "tutorial hell" and how do you escape it?</summary>

Completing many guided tutorials without being able to build independently, because the hard decisions were made for you. Escape by building small original projects, using tutorials only to fill specific gaps, and reading docs and real code.

</details>

<details>
<summary>What does T-shaped mean, and how does AI change the shape you should aim for?</summary>

One deep specialism plus broad working knowledge of adjacent areas. AI makes broad, shallow knowledge cheap to acquire on demand, so depth plus the judgement to verify AI output becomes the differentiator.

</details>

## Related

- [[ai-productivity/ai-for-learning]] for using AI as a tutor without outsourcing the thinking
- [[durable-skills-map]] for what to learn first
- [[domain-expertise]] for building the vertical bar of your T
- [[personal-brand-open-source]] for turning learning into visible work
- [[dsa/problem-solving-approach]] for a deliberate method for DSA practice
- [[ai-productivity/ai-interview-prep]] for applying these methods to interviews
