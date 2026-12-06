---
title: "AI fluency: working well with AI"
summary: "The 4D framework (Delegation, Description, Discernment, Diligence) for deciding what to hand to AI, describing it well, judging the output and taking responsibility, plus the automation, augmentation and agency modes."
parent: ai-fundamentals
order: 10
level: beginner
tags: [fluency]
updated: 2026-12-06
sources:
  - https://academy.claude.com/courses/ai-fluency-framework-foundations
  - https://academy.claude.com/courses/ai-fluency-for-builders
  - https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices
  - https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-hallucinations
---

## TL;DR

**AI fluency** is the skill of working with AI effectively, efficiently, ethically and safely. Anthropic's AI Fluency course organises it into four competencies, the **4Ds**: **Delegation** (deciding what the AI should do), **Description** (explaining it clearly), **Discernment** (judging what comes back) and **Diligence** (taking responsibility for the result). Description and Discernment form a loop you go around until the output is good enough.

## Core idea

### Why a framework at all

Knowing which buttons to press in a chat app is not the hard part. The hard parts are judgement calls: Is this a good task for AI? Did I explain it well enough? Is this answer actually right? Am I comfortable putting my name on it? Prompting tricks go out of date as models change; these judgement skills do not. The 4D framework, taught in Anthropic's AI Fluency courses, gives those judgement calls names so you can practise them deliberately.

### Three ways of working with AI

Before the 4Ds, it helps to name the **mode** of interaction, because each mode needs a different amount of oversight.

| Mode | What it means | Example | Your role |
| --- | --- | --- | --- |
| **Automation** | AI performs a defined task on your instruction | "Translate these 40 product descriptions into German" | Specify, then check samples |
| **Augmentation** | You and the AI think together, turn by turn | Brainstorming a talk outline and arguing about structure | Collaborator, decide every step |
| **Agency** | You configure an AI to act on its own, often for other people | A support agent that answers customer emails with tools | Designer and supervisor; set boundaries in advance |

The same person moves between modes all day. Fluency includes noticing which mode you are in, because "check a few samples" is fine for automation and dangerous for agency.

### The 4Ds

```mermaid
flowchart LR
  D1["Delegation: what should AI do?"] --> D2["Description: explain the task"]
  D2 --> D3["Discernment: judge the output"]
  D3 -->|not good enough| D2
  D3 -->|good enough| D4["Diligence: own and disclose the result"]
  D4 -.->|lessons learned| D1
```

#### Delegation

**Delegation** is deciding whether, when and how to involve AI. It has three parts:

- **Problem awareness**: understanding your goal and the work involved before reaching for a tool. If you cannot describe what "done" looks like, AI will not fix that.
- **Platform awareness**: knowing what the available systems can and cannot do. A chat model without web access cannot know yesterday's prices; a model with a code tool can do exact arithmetic; an agent with email access can send messages you did not read.
- **Task delegation**: splitting the work sensibly between you and the AI. Hand over what the AI does well (first drafts, summaries, variations, boilerplate code) and keep what needs your judgement, your accountability or knowledge the AI does not have.

A useful test: delegate tasks where checking the output is much cheaper than producing it, or where mistakes are easy to catch and cheap to fix.

#### Description

**Description** is communicating with the AI so it can do the work well. It also has three parts:

- **Product description**: what you want as the output. Audience, format, length, tone, what to include and exclude.
- **Process description**: how the AI should go about it. "First list the assumptions, then compare the options, then recommend one."
- **Performance description**: how the AI should behave during the interaction. "Be blunt and point out weaknesses", "Ask me questions before starting", "Act as a sceptical reviewer".

Description is where prompt engineering lives; [[prompt-engineering]] and its child topics go deep on it.

#### Discernment

**Discernment** is evaluating what the AI produces, mirrored on the same three parts:

- **Product discernment**: Is the output accurate, complete, appropriate for the audience, well structured?
- **Process discernment**: Did the reasoning make sense? Did it skip a step, assume something false, or answer a different question?
- **Performance discernment**: Did it behave as asked? Was it sycophantic, overconfident, too cautious, off-topic?

Discernment requires enough domain knowledge to notice errors. That is why AI accelerates experts more safely than novices: the expert spots the plausible-but-wrong sentence.

#### The Description-Discernment loop

Description and Discernment feed each other. You describe, the AI produces, you discern what is off, and you turn that judgement into a better description. Good practitioners do not expect the first answer to be final; they expect two to four turns of this loop and make each turn specific ("the second section assumes customers pay monthly; they pay yearly, redo the numbers") rather than vague ("make it better").

#### Diligence

**Diligence** is taking responsibility for how AI is used and what it produces:

- **Creation diligence**: choosing which AI systems to use and how, with ethics, privacy and security in mind. Should this confidential data go into this tool at all?
- **Transparency diligence**: being honest with the people affected about AI's role. Disclose AI assistance where your organisation, school or readers expect it.
- **Deployment diligence**: verifying and vouching for the output before you share or ship it. If it goes out under your name, you own its errors.

### Fluency for builders

Anthropic's AI Fluency for builders course applies the 4Ds to people who build products with AI help: decomposing a customer problem and deciding where AI fits, writing acceptance tests that define "done" before any code exists, judging AI-generated work for correctness, quality, fit, user experience and responsibility, and owning the decision to ship, fix or stop. The same thinking carries over when AI becomes part of the product itself. Delegation becomes "which steps of my workflow should the model do, and which should plain code do?" Description becomes system prompts, tool definitions and examples. Discernment becomes **evaluations** (automated tests of model output, see [[evals]]) and monitoring. Diligence becomes guardrails, logging, privacy reviews and clear disclosure to your users.

| 4D | As a user | As a builder |
| --- | --- | --- |
| Delegation | Should I ask AI for this? | Which pipeline steps use a model vs plain code? |
| Description | My prompt in the chat | System prompt, tools, few-shot examples |
| Discernment | Reading and checking the reply | Evals, test sets, monitoring, human review |
| Diligence | Disclose and verify before sharing | Guardrails, data handling, user disclosure, incident response |

## Explained simply

Think about delegating to a brand-new, very capable intern who knows a lot about the world but nothing about your team.

- **Delegation**: you decide what to give them. You would not hand them the CEO's board presentation on day one, but you would happily ask for a first draft of meeting notes.
- **Description**: you brief them properly. "Write up the meeting" gets you something generic. "One page for people who missed it, decisions first, then open questions with owners" gets you something useful.
- **Discernment**: you read what they produce with a critical eye. Is that number right? Did they misunderstand who owns the action item?
- **The loop**: you give specific feedback and they revise. Two rounds later, it is good.
- **Diligence**: when you forward it to your boss, it is your work now. You checked it, and if the team expects to know that the intern drafted it, you say so.

AI fluency is being a good manager of that intern, at the speed of a chat window.

## Example

These are worked scenarios you can try in any Claude app or chat interface. Each builds on the last.

### 1. Automation: a simple, well-described task

A weak first attempt:

```text
Summarise this article.
```

A fluent version that describes product, process and performance:

```text
<article>
[paste the article here]
</article>

Summarise the article above for busy engineering managers who have not read it.

Product: exactly 3 bullet points, each under 25 words, then one line starting
"So what:" that says why it matters for a team of 10 engineers.
Process: identify the article's main claim first, then the evidence for it.
Performance: if the article's evidence is weak or anecdotal, say so plainly.
```

Expected output shape (content depends on the article):

```text
- Main claim in under 25 words.
- Strongest piece of evidence in under 25 words.
- Key caveat or counterpoint in under 25 words.
So what: one sentence on the impact for a 10-person engineering team.
```

Discernment check: are all three bullets under 25 words, and does the "So what" follow from the article rather than from general knowledge?

### 2. Augmentation: the Description-Discernment loop

You are planning a talk. Turn 1:

```text
I'm giving a 20-minute talk to junior developers on "why tests matter".
Propose three different outlines with different angles. For each, give the
opening hook and the 4 main sections. Ask me two questions that would help
you pick the best one.
```

The AI returns three outlines and asks, for example, "Do they already write tests?" and "Is this live or recorded?". Turn 2 turns your discernment into description:

```text
They write almost no tests. It's live, with time for one short live demo.
Outline B is closest, but section 3 is too abstract: replace it with a live
demo where a refactor breaks something and a test catches it. Keep B's hook.
```

Expected result: a revised outline B with a concrete demo section. Notice the feedback names the exact problem and the exact fix; vague feedback ("make it better") gives vague revisions.

### 3. Delegation and Diligence on a real decision

A realistic case: your manager asks you to compare three vendors and recommend one.

```text
Context: we need an error-monitoring service for 3 web apps, about 2 million
events per month, team of 8, budget under 500 EUR/month. Must support EU data
residency.

Task: build a comparison table of the three vendors I paste below using ONLY
the pricing pages and docs I paste. Columns: monthly cost at our volume,
EU data residency (yes/no/unclear), key limits, source quote.
If a value is not in the pasted text, write "unclear" rather than estimating.
Then list the three most important questions I should ask each vendor's sales
team to resolve the unclear cells.

<vendor_docs>
[paste the three vendors' pricing and data-residency pages here]
</vendor_docs>
```

Expected output: a table where every cell is backed by a quote or marked "unclear", followed by a list of open questions.

What the 4Ds look like here:

- **Delegation**: the AI does the tedious extraction and comparison; you keep the final recommendation, because you know the team and carry the accountability.
- **Description**: volume, budget and constraints are stated; the AI is restricted to pasted sources.
- **Discernment**: you check every number against the source quote and recompute the cost at your volume yourself.
- **Diligence**: you did not paste confidential contract terms into a tool your company has not approved, and when you send the recommendation you mention that an AI assistant built the first comparison table, which you verified.

## Pitfalls

- **Delegating what you cannot evaluate.** If you could not tell a good answer from a bad one, you cannot use the output safely. Delegate within your competence, or pair the task with a reliable check (tests, a source, an expert).
- **Under-describing the task.** One-line prompts get generic results. State audience, purpose, format, constraints and what to do when information is missing.
- **Vague feedback in the loop.** "Make it better" wastes a turn. Name what is wrong and what you want instead.
- **Accepting fluent output as correct.** Polished prose hides errors well. Spot-check facts, numbers and quotes, especially anything you will act on or publish.
- **Forgetting platform limits.** Asking a model without web access about current prices, or a model without a code tool to do long arithmetic, invites confident errors.
- **Pasting sensitive data without thinking.** Check your organisation's rules on which tools may see customer data, credentials or confidential documents before you paste.
- **Hiding AI involvement where it matters.** If your teacher, client or reader expects disclosure, give it. Transparency protects trust when something later turns out wrong.
- **Treating agency like automation.** An agent that acts on its own (sends emails, edits files) needs boundaries, approval steps and monitoring set up in advance, not just a sample check.

> **Note:** The output is your responsibility once you use it. AI can draft, analyse and suggest, but Discernment and Diligence are the parts you cannot delegate.

## Revision questions

<details>
<summary>Name the 4Ds and say in one line what each is about.</summary>

Delegation: deciding what work AI should do and what you keep. Description: communicating the task clearly (product, process, performance). Discernment: critically evaluating the output, the reasoning and the behaviour. Diligence: taking responsibility through careful tool choice, transparency and verification before deployment.

</details>

<details>
<summary>What is the difference between automation, augmentation and agency?</summary>

Automation is AI doing a defined task on your instruction. Augmentation is you and AI collaborating turn by turn as thinking partners. Agency is configuring AI to act independently, often on behalf of others, which needs boundaries and oversight designed in advance.

</details>

<details>
<summary>Why do Description and Discernment form a loop?</summary>

Judging the output (Discernment) tells you what your description left unclear or wrong, and turning that judgement into specific feedback improves the next description. Iterating a few times is normal and usually faster than trying to write a perfect prompt first.

</details>

<details>
<summary>What would happen if a junior analyst delegated a legal summary they could not evaluate?</summary>

They could not catch plausible-sounding errors, so mistakes would pass straight into their work under their name. They should either involve someone who can evaluate it, constrain the AI to quoting the source text, or not delegate that task.

</details>

<details>
<summary>How do the 4Ds change when you build an AI feature instead of using a chat app?</summary>

Delegation becomes choosing which pipeline steps the model handles; Description becomes system prompts, tool definitions and examples; Discernment becomes automated evaluations and monitoring; Diligence becomes guardrails, data handling and disclosure to users.

</details>

<details>
<summary>Practical task: rewrite "Write an email to the team about the outage" using product, process and performance description.</summary>

For example: "Write a short email to our 12-person engineering team about yesterday's 40-minute checkout outage (details below). Product: under 150 words, subject line, what happened, impact, next steps with owners. Process: state the facts before the cause, and mark anything unconfirmed as 'under investigation'. Performance: calm, factual, no blame."

</details>

## Related

- [[ai-fundamentals]]
- [[prompt-engineering]]
- [[prompt-structure]]
- [[evals]]
- [[agent-safety]]
- [[claude-apps]]
