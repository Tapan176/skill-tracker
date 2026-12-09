---
title: "Learning faster with AI"
summary: "Techniques that make AI a tutor instead of a crutch: Socratic tutoring, explain-back, practice questions, spaced repetition, learning roadmaps, real Claude Academy courses, and how to avoid the illusion of competence."
parent: null
order: 40
level: beginner
tags: [learning, ai-tools, productivity, study]
updated: 2026-12-09
sources:
  - https://academy.claude.com/courses/claude-101
  - https://academy.claude.com/courses/ai-fluency-framework-foundations
  - https://academy.claude.com/courses/ai-fluency-for-students
  - https://www.nature.com/articles/s41539-023-00177-2
  - https://apps.ankiweb.net/
---

## TL;DR

AI can explain anything instantly, which feels like learning but often is not. Real learning comes from effort: retrieving, explaining and applying ideas, and spacing practice over days. Use AI to create that effort (quiz me, interrogate my explanation, give me a plan, review my attempt) instead of to skip it. Anthropic's free Claude Academy courses give a structured starting point.

## Explained simply

### The problem, before any jargon

AI can explain almost anything, instantly and clearly. That is exactly the trap. When you read a perfect explanation, it feels as if you understand. The next day, or the next time you face a problem without the AI open, the understanding is often gone.

Cognitive science separates two things. **Performance** is what you can do right now, with help. **Learning** is what you can do later, without help. A smooth explanation raises performance and gives you the **illusion of competence**: it felt clear, so you assume you know it. Studies of memory keep finding the same thing: effortful methods beat re-reading. The effort is not a side effect of learning, it is the mechanism.

So the question is not "can AI teach me?" but "can AI make me do the effortful things?" Used that way it is a very good study partner. Used to skip the effort, it feels productive and builds almost nothing. A rule of thumb: if you did not struggle, you probably did not learn.

### The picture to keep in your head

Learning is like going to the gym. Watching someone lift does not build your muscles. An AI that explains everything is an instructor who lifts the weights for you. Use it as a **spotter** instead. The four effortful methods map onto what a spotter does:

- **Retrieval practice**: recalling something from memory, with no notes. The spotter says "you lift it". In study terms, the AI sets questions and you answer before seeing anything.
- **Self-explanation**: saying why something works in your own words. The spotter watches your form. The AI plays a confused student or a strict examiner and finds the gaps.
- **Spaced repetition**: revisiting material at growing intervals, just before you would forget. The spotter schedules your next session. You use a flashcard tool such as Anki, with the AI drafting the cards.
- **Interleaving**: mixing different problem types in one session instead of doing fifty of the same, so you must work out which tool applies.

If you leave the session not tired, you did not train.

### Step by step: a 30-minute session on "HTTP caching"

1. **Minutes 0 to 5, attempt first.** Close the AI. Write everything you know about HTTP caching from memory. This is retrieval, and it also shows you what you do not know.
2. **Minutes 5 to 10, find the gaps.** Prompt: "Compare my notes to the MDN HTTP caching guide. List gaps. Do not rewrite my notes." The AI points at missing ideas; you do the fixing.
3. **Minutes 10 to 20, get quizzed.** Prompt: "Ask me 8 questions on Cache-Control, ETag and validation, one at a time, escalating difficulty. Grade each 0 to 3." You answer before seeing any key. Suppose you score 3, 3, 1, 2, 0, 3, 1, 3.
4. **Minutes 20 to 25, cards from misses only.** Prompt: "Make 10 Anki cards from my missed questions only." You read and edit each card (editing is itself learning) and delete weak ones.
5. **Minutes 25 to 30, summarise cold.** Write a three-sentence summary without looking. Add a calendar reminder to review in 3 days.

You leave with fixed gaps, cards aimed at the weak spots and a review date.

Spacing is just date arithmetic. With a simple fixed schedule of 1, 3, 7, 14 and 30 days after first learning on 2026-12-08, the reviews fall on 2026-12-09, 2026-12-11, 2026-12-15, 2026-12-22 and 2027-01-07. Tools such as Anki adapt the intervals to how well you recalled each card, which is better, but the fixed list shows the idea.

### Prompts that make you do the work

**Socratic tutor.** Tell the AI not to answer: "Do not give the answer or code until I have tried. Ask one question at a time. If I am stuck for two turns, give a hint, not the solution. After I solve it, summarise what I got right and wrong." Claude Academy's API course shows this with a math-tutor system prompt that turns Claude from solving into guiding.

**Explain-back (the Feynman technique).** Explain the concept in simple words as if teaching a beginner, notice where you stumble, then return to the source. With AI: "I will explain how database indexes work. Play a curious beginner. After my explanation list what I got right, what I got wrong or skipped, and three follow-up questions. Do not teach me yet." You write your explanation first, then compare.

**Practice questions.** Give your notes and ask for ten questions of mixed types (definition, compare, debug this, predict the output, "why") with no answers shown. Have it grade you and name the missing idea. Check the answer key against your source, because generated keys can be wrong.

**Worked examples with fading.** Ask for one fully solved problem, then a similar one with one step blanked, then one with only the problem.

**Roadmaps.** Give goal, current level, weekly hours and deadline, and ask for milestones with one project each. Then pressure-test it: ask what you can skip, cross-check with an official syllabus, and tell it "do not invent URLs; mark each resource as official docs, course, or your suggestion to verify". Re-plan every two weeks from results, not feelings.

**Build, then review.** Write the code yourself first, then ask the AI to review it and explain trade-offs. For an unfamiliar repo: "Walk me through how a request flows from the route to the database. Then quiz me."

### Where to find structured courses

Claude Academy (academy.claude.com) is Anthropic's free learning site. As of December 2026, a sensible order for a software engineer is Claude 101, AI capabilities and limitations, the AI Fluency framework, Claude Code 101, Claude Code in action, then the AI-native SDLC playbook. Catalogues change, so check the site for the current list.

### How to spot real learning versus the illusion

- You can explain it aloud with no notes, and it holds up when someone asks "why?".
- You can solve a new variant of the problem with the AI switched off.
- You predict what code will print before you run it.
- If you can follow an explanation but cannot produce it yourself, that is a **fluency trap**. Go back to retrieval.
- A good learning prompt makes you produce something (an answer, an explanation, code) before the AI says anything. If the AI speaks first, you are mostly reading.
- Keep a log of your mistakes and ask the AI to find the pattern, and run a periodic no-AI check. Related: [[ai-interview-prep]], [[ai-research-workflows]].

## Core idea

### Why instant answers can hurt learning

Cognitive science separates **performance** (what you can do right now with help) from **learning** (what you can do later without help). Reading a perfect explanation raises performance and creates the **illusion of competence**: it feels clear, so you think you know it. Memory research consistently finds that effortful methods beat re-reading: **retrieval practice** (recalling from memory), **spaced repetition** (revisiting at growing intervals), **interleaving** (mixing problem types) and **self-explanation**. AI is useful when it makes you do these things, harmful when it does the thinking for you. A rule of thumb: if you did not struggle, you probably did not learn.

### Technique 1: Socratic tutoring

Tell the AI not to give the answer; make it ask questions and give hints in escalating levels.

```text
Act as a Socratic tutor for <topic>. Do not give the answer or code until I
have tried. Ask one question at a time. If I am stuck for two turns give a
hint, not the solution. After I solve it, summarise what I got right and wrong.
Start by asking what I already know about <topic>.
```

Claude Academy's API course shows exactly this idea with a math-tutor system prompt that changes Claude from solving to guiding with questions. See [System prompts in Building with the Claude API](https://academy.claude.com/courses/building-with-the-claude-api/system-prompts). Some chat apps also ship a built-in learning or study style; check your app's current options.

### Technique 2: Explain-back (the Feynman technique)

**Feynman technique**: explain a concept simply in your own words as if teaching a beginner, find where you stumble, then go back to the source. With AI, you play the teacher and the AI plays a confused student or a strict examiner.

```text
I will explain how database indexes work. Play a curious beginner. After my
explanation, list (1) what I got right, (2) what I got wrong or skipped,
(3) three follow-up questions a sharp interviewer would ask. Do not teach me
yet. Wait for my explanation.
```

Write or say your explanation first, then compare it with the AI's corrections.

### Technique 3: Generate practice questions (retrieval practice)

Ask for questions at mixed difficulty, answer from memory, then have it grade you against a rubric.

- Provide your notes or the chapter and ask for 10 questions with no answers shown.
- Ask for question types: definition, compare-and-contrast, debug this, predict the output, design a small system, "why" questions.
- Have it grade your answers 0 to 3 and name the missing idea.
- Re-ask missed questions later.

To guard against hallucinated questions or wrong answer keys, check the key against your source material or official docs. For interview-style practice see [[ai-interview-prep]].

### Technique 4: Spaced repetition

**Spaced repetition** schedules reviews just before you would forget. Tools: Anki (open source, free desktop), Mochi, RemNote, Obsidian plugins. AI helps by drafting flashcards from your notes.

```text
From the notes below, write 15 Anki cards as tab-separated "front<TAB>back".
Each card tests one fact or idea. Prefer "why" and "when" cards over trivia.
Cloze deletions allowed ({{c1::...}}). Do not invent facts not in the notes.
```

You must review and edit the cards (editing is itself learning), and delete weak ones. A typical simple schedule: review after 1 day, 3 days, 7, 14, 30; Anki's algorithm does this for you.

### Technique 5: Learning roadmaps

Ask the AI to build a plan, then pressure-test it.

1. State your goal, current level, weekly hours and deadline.
2. Ask for a roadmap with milestones, one project per milestone and a way to test yourself at the end.
3. Ask what to skip for your goal and what prerequisites you may be missing.
4. Cross-check with an authoritative curriculum (official docs, a university syllabus, this site's roadmaps) because models can invent resources or order topics oddly.
5. Re-plan every two weeks based on results, not feelings.

### Technique 6: Learn by building with AI as reviewer

Write the code yourself first, then ask the AI to review it, suggest what you missed and explain trade-offs. Alternatively, have it generate a small project spec at your level, and you implement it. Use the agent to explain unfamiliar code in an existing repo: "Walk me through how a request flows from the route to the database. Then quiz me."

### Technique 7: Other useful modes

- **Worked examples with fading**: ask for a fully worked solution, then a similar problem with one step blanked, then one with only the problem.
- **Analogies and multiple representations**: "explain it three ways: analogy, diagram (Mermaid), code".
- **Compare and contrast**: ask for a table of two similar concepts, then quiz yourself on the differences.
- **Error analysis**: keep a log of mistakes and ask AI to find the pattern.
- **Voice mode**: talk through a concept aloud while walking; see the Academy tutorial on [voice mode versus dictation](https://academy.claude.com/tutorials/how-to-choose-between-voice-mode-and-dictation).

### Claude Academy courses

Claude Academy (academy.claude.com) is Anthropic's learning site. Courses listed there as of December 2026, grouped for a software engineer who wants to use AI well:

| Goal | Course | Level | Link |
| --- | --- | --- | --- |
| First steps with Claude | Claude 101 | Beginner | https://academy.claude.com/courses/claude-101 |
| Understand strengths and limits | AI capabilities and limitations | Beginner | https://academy.claude.com/courses/ai-capabilities-and-limitations |
| Think and collaborate well with AI | AI Fluency: Framework and foundations | Beginner | https://academy.claude.com/courses/ai-fluency-framework-foundations |
| Learning-specific guidance | AI Fluency for students | Intermediate | https://academy.claude.com/courses/ai-fluency-for-students |
| Technical audience | AI Fluency for builders | Beginner | https://academy.claude.com/courses/ai-fluency-for-builders |
| Coding agent basics | Claude Code 101 | Beginner | https://academy.claude.com/courses/claude-code-101 |
| Coding agent in practice | Claude Code in action | Intermediate | https://academy.claude.com/courses/claude-code-in-action |
| Whole development lifecycle | The AI-native SDLC playbook | Advanced | https://academy.claude.com/courses/ai-native-sdlc-playbook |
| Reusable agent procedures | Introduction to agent skills | Intermediate | https://academy.claude.com/courses/introduction-to-agent-skills |
| Delegation | Introduction to subagents | Intermediate | https://academy.claude.com/courses/introduction-to-subagents |
| Tool connections | Introduction to Model Context Protocol | Intermediate | https://academy.claude.com/courses/introduction-to-model-context-protocol |
| Build with the API | Building with the Claude API | Intermediate | https://academy.claude.com/courses/building-with-the-claude-api |
| Measure model output | Introduction to evals | Intermediate | https://academy.claude.com/courses/introduction-to-evals |
| Agents and people | Building effective human-agent teams (beta) | Beginner | https://academy.claude.com/courses/building-effective-human-agent-teams |

Suggested order for this roadmap's reader: Claude 101, AI capabilities and limitations, AI Fluency framework, Claude Code 101, Claude Code in action, then the AI-native SDLC playbook. Academy also hosts short tutorials and use cases (for example practice case interviews with feedback, https://academy.claude.com/use-cases/practice-case-interviews-with-feedback). Other free and structured sources: official documentation, university open courseware (MIT OpenCourseWare, CS50), DeepLearning.AI short courses, and this site. Catalogues change; check the Academy site for the current list.

### Avoiding the illusion of competence

```mermaid
flowchart TD
  A["Ask AI to explain"] --> B{"Can you explain it back without looking?"}
  B -->|"No"| C["Retrieve: close tab, write from memory"]
  C --> D["Compare with source, fix gaps"]
  D --> B
  B -->|"Yes"| E{"Can you apply it to a new problem?"}
  E -->|"No"| F["Do practice problems, build a small thing"]
  F --> E
  E -->|"Yes"| G["Schedule spaced review"]
```

Self-tests for real understanding: explain it aloud with no notes; solve a new variant with AI off; teach someone; predict what code will print before running it; write the test first. Check for **fluency traps**: you can follow an explanation but cannot produce it.

Also use AI honestly in graded or hiring settings: follow your school's or employer's rules, and never use it covertly in a live interview ([[ai-interview-prep]]). Skills you outsource entirely will atrophy ([[ai-safety-privacy-users]]); the career case for keeping them is in [[career/learning-how-to-learn]].

## Example

### Example 1: a 30-minute study session on "HTTP caching"

```text
0-5 min   Attempt: write everything you know about HTTP caching from memory.
5-10 min  Prompt: "Compare my notes to the MDN HTTP caching guide. List gaps.
          Do not rewrite my notes."
10-20 min Prompt: "Ask me 8 questions on Cache-Control, ETag and validation,
          one at a time, escalating difficulty. Grade each 0-3."
20-25 min Prompt: "Make 10 Anki cards from my missed questions only."
25-30 min Write a 3-sentence summary without looking. Add a calendar reminder
          for review in 3 days.
```

Expected outcome: you leave with known gaps fixed, cards for the weak spots and a review date.

### Example 2: a Python script that builds a spaced review schedule

```python
from datetime import date, timedelta

INTERVALS_DAYS = [1, 3, 7, 14, 30]   # simple fixed schedule

def schedule(topic: str, start: date) -> list[tuple[str, date]]:
    # one review date per interval, counted from the day first learned
    return [(topic, start + timedelta(days=d)) for d in INTERVALS_DAYS]

for topic, when in schedule("HTTP caching", date(2026, 12, 8)):
    print(when.isoformat(), topic)
```

Output:

```text
2026-12-09 HTTP caching
2026-12-11 HTTP caching
2026-12-15 HTTP caching
2026-12-22 HTTP caching
2027-01-07 HTTP caching
```

Real tools adapt intervals to how well you recalled each card; this fixed version is the simplest baseline. Time O(k) for k intervals.

### Example 3: a learning-roadmap prompt with guardrails

```text
Goal: pass backend interviews in 12 weeks. Level: know Python, little SQL.
Time: 8 hours a week. Build a week-by-week roadmap with one deliverable per
week and a self-test. Mark each resource as "official docs", "course", or
"your suggestion; verify exists". Do not invent URLs. Ask me up to 3
clarifying questions first.
```

The "do not invent URLs" and "verify exists" lines reduce fabricated resources; still open each link yourself.

## Pitfalls

- **Passive reading of AI explanations**: feels productive, builds little. Always follow with retrieval.
- **Letting AI write the code you are trying to learn**: use it for hints and review, not first drafts, when the goal is skill.
- **Trusting answer keys and facts blindly**: models make errors, especially on recent or niche topics. Verify against official docs ([[ai-research-workflows]]).
- **Endless tool and prompt tinkering**: building the perfect study system is procrastination. Study first, optimise later.
- **Cards that test trivia**: prefer "why" and "when" cards and one idea per card.
- **Skipping spacing**: a single long cram fades fast; short repeated sessions beat it.
- **Dependence**: if you cannot do it with AI switched off, you have not learned it yet. Run periodic no-AI checks.
- **Over-trusting a generated roadmap**: it may order topics badly or invent resources.

> **Note:** A good test of a learning prompt is whether it makes you produce something (an answer, an explanation, code) before the AI says anything. If the AI speaks first, you are mostly reading.

## Revision questions

<details>
<summary>What is the illusion of competence and how does AI make it worse?</summary>

It is the feeling of understanding produced by fluent explanations or re-reading, without the ability to recall or apply the idea later. AI intensifies it by producing instant, polished explanations that require no effort from you. Counter it with retrieval, explain-back and new-problem practice.

</details>

<details>
<summary>How would you configure an AI as a Socratic tutor?</summary>

Instruct it not to give answers until you attempt, to ask one question at a time, to give graded hints after you are stuck, and to summarise your errors at the end. Put this in a system prompt, project instruction or the first message.

</details>

<details>
<summary>What is spaced repetition and how can AI help without undermining it?</summary>

Reviewing material at increasing intervals just before forgetting. AI can draft flashcards from your notes, but you should edit them and review with a scheduler such as Anki. Cards that test why and when are more valuable than trivia.

</details>

<details>
<summary>How do you apply the Feynman technique with an AI?</summary>

Explain the concept yourself in simple words first, have the AI play a beginner or examiner and list gaps and follow-up questions, then return to the source to fix gaps and explain again.

</details>

<details>
<summary>How do you reduce the risk of learning wrong facts from an AI?</summary>

Ask for sources and open them, cross-check against official docs or a syllabus, test claims by running code, ask the model what it is unsure about and be extra cautious with recent versions and niche topics.

</details>

<details>
<summary>Which Claude Academy courses would you take to learn coding with Claude, and in what order?</summary>

Claude 101, then AI capabilities and limitations and the AI Fluency framework, then Claude Code 101 and Claude Code in action, and finally the AI-native SDLC playbook. Check academy.claude.com for the current catalogue.

</details>

## Related

- [[prompting-everyday-work]] for the prompt types behind these techniques
- [[ai-interview-prep]] for mock interviews and rubrics
- [[ai-research-workflows]] for verifying what you learn
- [[ai-safety-privacy-users]] for over-reliance and skill atrophy
- [[career/learning-how-to-learn]] for the broader learning strategy
- [[ai-engineering/ai-fluency]] for the AI Fluency framework
- [[agentic-coding-workflow]] for learning by building with an agent
