---
title: "Writing and communication with AI"
summary: "Using AI to write design docs, PR descriptions, emails, status updates and meeting notes faster, while keeping your own voice and judgement: editing versus generating, drafting patterns and review habits."
parent: null
order: 60
level: beginner
tags: [ai, writing, communication]
updated: 2026-12-09
sources:
  - https://docs.claude.com/en/docs/build-with-claude/prompt-engineering/overview
  - https://academy.claude.com/courses/claude-101
  - https://academy.claude.com/courses/ai-fluency-framework-foundations
  - https://google.github.io/eng-practices/review/developer/cl-descriptions.html
---

## TL;DR

AI is excellent at turning rough notes into structured prose and at editing text you wrote; it is poor at knowing your context, your decisions and your voice. Give it your raw material and constraints, ask for a draft or an edit, then read it as the author who is accountable for every sentence. Use it more for **editing** than for **generating from nothing**, and never send what you have not read.

## Explained simply

### The problem, before any jargon

Engineers write a lot: pull request descriptions, design docs, commit messages, emails, status updates, incident reports, tickets. It is tedious, and the tedious part is usually the shape (structure, tone, length), not the thinking. AI is very good at shape. It is much worse at knowing your context: the decision you made last Thursday, the approach you discarded, your team's tone, the number you measured.

So the problem is how to use AI to save time on writing without sending out something that is generic, subtly wrong or not in your voice. Whatever you send carries your name, not the tool's.

### The picture to keep in your head

Imagine a very quick editor who has never met your team.

- Hand them **blank paper** and a one-line request and they write something plausible and bland. This is **generating**: the model produces text from a short instruction. Every factual detail it adds is a guess, unless you supplied it.
- Hand them **your scribbled notes**, say who will read the result and what you want the reader to do, and you get a clean version in seconds. This is **editing**: you supply the content and the model improves the form (tighten, restructure, change tone, find gaps). It is safer because the facts are yours.

The rule that follows: **put your thinking into the input and the model's skill into the form.** A rough bullet list of true statements plus "turn this into a clear status update" beats "write a status update about the migration".

Where the analogy breaks: a human editor might phone you to ask whether the migration really shipped. The model will not. It writes what is plausible, so you are the one who knows that the "database change" was postponed.

### Step by step: notes to a PR description

A **PR description** (pull request description) tells reviewers what changed, why, how it was tested and what to look at. Here is the whole flow with a real example.

1. **Collect true raw facts.** Your notes:
   - adds an idempotency key to `POST /refunds`
   - reason: double refunds when mobile clients retry after a timeout
   - stored in the refunds table, unique index on (merchant_id, idempotency_key)
   - tested with unit tests, and 50 duplicate requests replayed in staging all returned the same refund id
   - behind flag `refund_idempotency`, default off, enable for 5 percent first
2. **Write the prompt with audience, sections and a guard.** "Write a PR description for reviewers on the payments team. Sections: Summary, Why, How it was tested, Risk and rollout. Do not add any facts that are not in the notes."
3. **Read the draft.** It gives a one-line summary, the mobile-retry reason, the test evidence, and the flag and 5 percent rollout. Every sentence traces back to a note.
4. **Check what it could not know.** The model sees your notes but not the approach you rejected or the reviewer's concern from last week. Add anything that matters.
5. **Send it as yours.**

The last instruction in step 2 ("do not add facts") is what keeps the output honest. Without it, models tend to fill gaps with plausible but invented detail, such as a test you did not run.

### The same idea for other documents

- **Design docs and RFCs.** A design doc explains the problem, options and chosen approach so others can review before code is written. Use AI to organise a messy brainstorm into context, goals, non-goals, proposal, alternatives, risks and rollout, and to play a sceptic ("list the five hardest questions a senior engineer would ask"). It must not invent numbers or alternatives you did not consider.
- **Commit messages.** A short imperative subject line (about 50 characters) and an optional body for the why. AI drafts from the diff; you add the why.
- **Emails and chat.** Paste the thread, state your goal and your relationship to the reader, ask for two variants. Check names, dates and commitments, since a polite draft can accidentally promise something.
- **Status updates.** Give it ticket titles and merged PRs, ask for done, doing, blocked, next. Make sure nothing started is described as finished.
- **Meeting notes.** Ask for decisions, action items as owner, task and date, and unanswered questions, writing "unassigned" where nothing was stated. Get consent before recording and follow company policy ([[ai-safety-privacy-users]]).
- **Postmortems.** Supply the timeline and facts. Keep a blameless tone, and never let it smooth over uncertainty about the cause.

### Keeping your own voice

Default AI prose is recognisable: smooth, hedged, full of stock openers and tidy triplets. Readers notice, and it can signal low effort.

- Paste two or three samples of your own writing and ask it to match them.
- Prefer editing prompts such as "shorten by 30 percent without changing meaning".
- Write the opening paragraph yourself, since it sets your thesis and voice.
- Replace generic words with specific details only you know.
- Read it aloud. If you would not say it, change it.

### How you will use this

- A rewrite for a different reader: "Rewrite for a non-technical VP, 120 words."
- A shortening pass: "Cut to half the length, keep all numbers."
- Structure for messy notes: "Organise into context, decision, risks."
- A pre-send critique: "Act as a sceptical reviewer and list the weakest claims", or "What would a reader still be confused about?"
- A tone shift: "Make this firmer but polite."
- A final habit: if you cannot explain a paragraph to a colleague without looking at it, you should not have sent it. Related: [[context-projects-memory]], [[career/communication-for-engineers]].

## Core idea

### Generating versus editing

Two very different jobs hide under "write with AI".

- **Generating**: the model produces text from a short instruction. Fast, but generic, and every factual detail it adds is a guess unless you supplied it.
- **Editing**: you supply the content and the model improves its shape: tighten, restructure, change tone, fix grammar, find gaps. Safer, because the facts are yours.

A good rule: put your thinking into the input and the model's skill into the form. A rough bullet list of true statements plus "turn this into a clear status update" beats "write a status update about the migration".

### Where writing matters for engineers

Engineers write more than they expect: design docs, RFCs, PR descriptions, commit messages, incident reports, status updates, emails and chat messages, documentation, and tickets. Clear writing is a career multiplier (see [[career/communication-for-engineers]]). AI helps with the mechanical parts so you can spend your time on the thinking.

### Document types and how to use AI for each

#### Design docs and RFCs

A **design doc** explains a problem, the options considered and the chosen approach so others can review before code is written. AI helps by:

- Turning your messy brainstorm into the standard structure (context, goals, non-goals, proposal, alternatives, risks, rollout).
- Playing a sceptical reviewer: "List the five hardest questions a senior engineer would ask about this design."
- Checking consistency: "Do the goals and the proposal contradict anywhere?"
- It must not invent numbers, constraints or alternatives you did not consider. Supply the facts.

#### Pull request descriptions

A good **PR description** says what changed, why, how it was tested and what a reviewer should look at. Give the model the diff (or a summary) and your intent. Ask for: summary, motivation, risk, test plan, rollout notes. Then correct anything the model inferred wrongly, because it sees the diff but not the reasons or the discarded approaches.

#### Commit messages

A **commit message** has a short subject line (about 50 characters, imperative mood) and an optional body explaining why. AI can draft it from the staged diff; you add the why.

#### Emails and chat messages

Use AI to change tone (more direct, more diplomatic), shorten, or draft a first reply to a long thread. Paste the thread, state your goal and the relationship ("my manager", "an external client"), and ask for two variants of different lengths. Check names, dates and commitments, because a polite draft can accidentally promise something.

#### Status updates and standups

Give it raw material (ticket titles, merged PR list, your notes) and a format (done, doing, blocked, next). It is excellent at summarising structured data; be sure it does not claim work was finished when it was only started.

#### Meeting notes and action items

Transcription and summary tools capture what was said. Your job is to confirm decisions and owners. Ask for: decisions made, open questions, action items with owner and date, and anything ambiguous that should be clarified in writing. Get consent before recording, and follow company policy (see [[ai-safety-privacy-users]]).

#### Documentation and READMEs

AI is good at first drafts from code, but docs describe intent and usage, which code does not show. Provide examples and the audience ("new engineers on the team"), then run every code sample.

#### Incident reports and postmortems

Give the timeline and facts; ask for structure (impact, timeline, root cause, contributing factors, follow-ups). Keep the blameless tone and never let the model smooth over uncertainty about the cause.

#### Performance reviews, promotion packets and resumes

Useful for organising evidence and sharpening phrasing. Only claim what you did; models tend to inflate. See [[ai-interview-prep]] for resume-specific guidance.

### Writing workflow

```mermaid
flowchart LR
  A["Your raw notes and facts"] --> B["Prompt: audience, goal, format"]
  B --> C["AI draft"]
  C --> D["You check facts and tone"]
  D --> E{"Sounds like you?"}
  E -- "No" --> F["Edit or re-prompt with example"]
  F --> C
  E -- "Yes" --> G["Send or publish"]
```

### Keeping your own voice

AI default prose is recognisable: smooth, hedged, full of stock phrases and tidy triplets. Readers notice, and it can signal low effort. To keep your voice:

- **Show a sample.** Paste two or three things you wrote and ask the model to match the style, or use a saved style or custom instruction (see [[context-projects-memory]]).
- **Edit, do not accept.** Cut filler openings and closings, replace generic words with specific ones, and add the detail only you know.
- **Prefer editing prompts.** "Shorten by 30 percent without changing meaning" keeps your words.
- **Write the first paragraph yourself.** The opening sets your voice and the thesis; let AI help with the rest.
- **Read it aloud.** If you would not say it, change it.

### Prompt patterns for writing

| Pattern | Prompt shape | Use when |
| --- | --- | --- |
| **Rewrite for audience** | "Rewrite for a non-technical VP, 120 words" | Same facts, different reader |
| **Compress** | "Cut to half the length, keep all numbers" | Long drafts |
| **Structure** | "Organise into context, decision, risks" | Messy notes |
| **Critique** | "Act as a sceptical reviewer, list the weakest claims" | Before sending docs |
| **Tone shift** | "Make this firmer but polite" | Difficult emails |
| **Style match** | "Match the tone of the samples below" | Voice consistency |
| **Question list** | "What would a reader still be confused about?" | Finding gaps |
| **Translate** | "Translate to German keeping technical terms in English" | Multilingual teams |

### Disclosure and integrity

Norms vary. Many workplaces accept AI-assisted drafting but expect you to own the result. Some contexts (academic work, regulated documents, open-source projects with AI policies) require disclosure or forbid generated text. When unsure, ask. Never present AI-generated content as the output of experiments or reviews that did not happen.

## Example

### 1. Turning notes into a PR description

Input prompt:

```text
Write a PR description from my notes. Audience: reviewers on the payments team.
Sections: Summary, Why, How it was tested, Risk and rollout.
Notes:
- adds idempotency key to POST /refunds
- reason: double refunds when mobile clients retry after timeout
- stored in refunds table, unique index on (merchant_id, idempotency_key)
- tested: unit tests, replayed 50 duplicate requests in staging, all returned the same refund id
- behind flag refund_idempotency, default off, enable for 5 percent first
Do not add any facts that are not in the notes.
```

Typical output (abridged):

```markdown
## Summary
Adds an idempotency key to `POST /refunds` so retried requests return the original refund.

## Why
Mobile clients retry after timeouts, which created duplicate refunds.

## How it was tested
Unit tests; 50 duplicate requests replayed in staging all returned the same refund id.

## Risk and rollout
New unique index on (merchant_id, idempotency_key). Behind flag `refund_idempotency`, default off; enable for 5 percent first.
```

The last instruction ("do not add facts") is what keeps the output honest.

### 2. A critique pass on a design doc

```text
Below is my design doc for moving sessions from Postgres to Redis.
Act as a sceptical staff engineer. Give me the 5 hardest questions you would ask,
the weakest assumption, and anything missing from the Risks section.
Do not rewrite the doc.
```

You get questions such as failover behaviour and eviction under memory pressure, which you answer in the doc yourself.

### 3. Meeting notes to action items

```text
Transcript below. Output only:
1. Decisions (one line each)
2. Action items as "owner | task | due date or 'no date given'"
3. Questions nobody answered
If an owner or date was not stated, write "unassigned". Do not guess.
```

## Pitfalls

- **Sending unread output.** Hallucinated details (a wrong date, a promised feature) are your mistakes once sent.
- **Letting the model invent facts in docs.** Add "use only the facts below" and check numbers.
- **Generic AI voice.** Stock openers, excessive hedging and bullet overload make writing forgettable. Edit for specificity.
- **Pasting confidential material.** Customer data, unreleased plans and credentials do not belong in tools your company has not approved.
- **Over-polishing short messages.** A one-line chat reply does not need AI; the effort is better spent where clarity matters.
- **Losing the thinking.** If AI does all the writing, you may stop clarifying your own ideas. Write the core argument yourself first.
- **Tone mismatches across cultures or relationships.** A "polished" email may read cold to a close colleague; adjust.
- **Overstating achievements** in reviews and resumes; models inflate by default.

> **Note:** If you cannot explain a paragraph to a colleague without looking at it, you should not have sent it. The author is accountable, not the tool.

## Revision questions

<details>
<summary>When should you use AI to edit rather than generate, and why?</summary>

Edit when the content matters and you hold the facts: the model only changes form, so the risk of invented details is low. Generate when you need options, structure or a first draft on a topic where you will supply or verify the content afterwards. Editing keeps your voice and accountability intact.

</details>

<details>
<summary>How do you get a useful PR description from an AI tool without it inventing details?</summary>

Provide the diff or summary plus your intent, reasoning, test evidence and rollout plan, specify the sections you want, and instruct it to use only the supplied facts. Then read the result and correct anything inferred, since the model cannot know rejected approaches or context outside the diff.

</details>

<details>
<summary>How do you keep a consistent personal voice when using AI?</summary>

Give writing samples or a saved style, prefer editing prompts such as shorten or restructure, write the opening yourself, remove stock phrases, add specifics only you know, and read the result aloud. Reject text you would not naturally say.

</details>

<details>
<summary>What are the risks of AI meeting summaries and how do you reduce them?</summary>

Missed or misattributed decisions, invented action items, and privacy or consent issues around recording. Ask for decisions, owners and open questions with "unassigned" when unstated, confirm key items with attendees in writing, and follow company recording and data policy.

</details>

<details>
<summary>Is it acceptable to use AI for a design doc? What is your responsibility?</summary>

Usually yes, if workplace policy allows it. You remain responsible for correctness: the problem framing, constraints, alternatives and trade-offs must come from your own analysis and be verified. Use AI for structure, critique and clarity, not to supply decisions or numbers you have not checked.

</details>

## Related

- [[context-projects-memory]] for storing style and project context
- [[prompting-everyday-work]] for prompt patterns used here
- [[ai-safety-privacy-users]] for what not to paste
- [[ai-research-workflows]] for checking facts before you write them
- [[career/communication-for-engineers]] for the human skills behind good writing
- [[software-engineering/code-review-collaboration]] for PR and review practice
- [[ai-engineering/ai-fluency]] for the delegation and discernment framework
