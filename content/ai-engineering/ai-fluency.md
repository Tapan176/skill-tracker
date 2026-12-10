---
title: "AI fluency: working well with AI"
summary: "The 4D framework (Delegation, Description, Discernment, Diligence) for deciding what to hand to AI, describing it well, judging the output and taking responsibility, plus the automation, augmentation and agency modes."
parent: ai-fundamentals
order: 10
level: beginner
tags: [fluency]
updated: 2026-12-09
sources:
  - https://academy.claude.com/courses/ai-fluency-framework-foundations
  - https://academy.claude.com/courses/ai-fluency-for-builders
  - https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices
  - https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-hallucinations
---

## TL;DR

**AI fluency** is the skill of working with AI effectively, efficiently, ethically and safely. Anthropic's AI Fluency course organises it into four competencies, the **4Ds**: **Delegation** (deciding what the AI should do), **Description** (explaining it clearly), **Discernment** (judging what comes back) and **Diligence** (taking responsibility for the result). Description and Discernment form a loop you go around until the output is good enough.

## Explained simply

### The problem, before any jargon

Most people learn an AI chat app in five minutes: type a question, get an answer. The trouble starts afterwards. Someone asks the AI to summarise a report and forwards the summary without noticing a wrong number. Someone else pastes a confidential contract into a tool their company has not approved. A third person gets a bland, generic answer, decides "AI is useless for this", and gives up, when a better request would have worked.

None of these are button problems. They are judgement problems: Should I use AI for this at all? Did I explain what I need? Is the answer right? Am I willing to put my name on it? Prompting tricks change every time models change, but these questions stay the same. **AI fluency** is the skill of answering them well, so that your work with AI is effective, efficient, ethical and safe. Anthropic's AI Fluency course breaks it into four named skills, the **4Ds**, so you can practise each one on purpose.

### The picture to keep in your head

Picture a brand-new intern who is fast, widely read and tireless, but knows nothing about your team, your customers or today's news, and who sometimes says wrong things in a very confident voice.

- **Delegation** is deciding what to hand the intern. You need to understand your own goal first (**problem awareness**), know what this intern can and cannot do (**platform awareness**: no web access means no current prices; a code tool means exact arithmetic), and split the work sensibly between the two of you (**task delegation**). A good rule: hand over work where checking the result is much cheaper than doing it yourself.
- **Description** is how you brief the intern. A good brief covers three things: the **product** (what the finished thing looks like: audience, format, length, tone), the **process** (how to go about it: "list the assumptions first, then compare"), and the **performance** (how to behave while working: "be blunt", "ask me questions before starting").
- **Discernment** is reading the intern's work critically, on the same three levels: is the **product** accurate and complete, did the **process** make sense or skip a step, and did the **performance** match what you asked (too flattering, too confident, off-topic)?
- The **Description-Discernment loop** is the feedback cycle: you brief, they produce, you spot what is off, you give a sharper brief. Expect two to four rounds, not one.
- **Diligence** is owning the result. Choose tools responsibly, especially with private data (**creation diligence**). Be honest about AI's role where people expect to know (**transparency diligence**). Check and vouch for the work before it goes out under your name (**deployment diligence**).

The intern picture also explains the three **modes** of working. Giving the intern a clear, repeatable job ("translate these 40 descriptions") is **automation**. Thinking out loud together, turn by turn, is **augmentation**. Setting the intern up to act on their own for other people, like answering customer emails with tools, is **agency**, and it needs boundaries agreed in advance because you will not see every action.

### Step by step: summarising customer interviews

Priya, a product manager, has transcripts of 12 customer interviews and needs a one-page summary for her team by Friday.

1. **Delegation, problem awareness.** She writes down what "done" means: the top 3 problems customers mention, how many of the 12 mentioned each, and one direct quote per problem. Without that definition, no tool could help.
2. **Delegation, platform awareness.** The transcripts contain customer names and company details. She checks which AI tool her company has approved for customer data and uses that one.
3. **Delegation, task split.** The AI does the tedious reading and grouping. Priya keeps the final ranking, because she knows which customers matter most to the business.
4. **Description.** Her first prompt is "Summarise these interviews." It returns a vague page of themes. Her second prompt states product ("top 3 problems, a count out of 12 for each, one exact quote each, under 300 words"), process ("first list every problem each customer mentions, then group them") and performance ("if a problem is mentioned by only one customer, say so instead of calling it a trend").
5. **Discernment, round 1.** The AI says 9 of 12 customers complained about onboarding. Priya checks the list from step 4's process: only 6 did. The model counted the same customer more than once. One quote is also slightly reworded.
6. **The loop.** She replies specifically: "Your count for onboarding includes customers 3 and 7 twice. Recount by customer, not by mention. Quotes must be copied exactly; mark any you cannot find word for word."
7. **Discernment, round 2.** The new count says 6 of 12, which matches her check, and the quotes now match the transcripts.
8. **Diligence.** She removes customer names before sharing the page more widely, and adds a line saying an AI assistant produced the first draft, which she checked against the transcripts.

| Round | Prompt quality | Onboarding count | Quotes exact? |
| --- | --- | --- | --- |
| 1 | "Summarise these" | not given | not given |
| 2 | Product, process, performance | 9 of 12 (wrong) | one reworded |
| 3 | Specific feedback | 6 of 12 (correct) | yes |

Notice that the biggest improvement came from specific feedback, not from a cleverer first prompt.

### Why discernment needs knowledge

Fluent AI output reads well even when it is wrong, so spotting mistakes takes enough knowledge of the subject to notice them. That is why AI speeds experts up more safely than beginners: the expert catches the plausible but wrong sentence. If you could not tell a good answer from a bad one, either keep that task yourself or attach a reliable check, such as a source, a test or an expert reviewer.

### From user to builder

The same four skills apply when AI becomes part of a product. Delegation becomes "which steps should the model do, and which should plain code do?". Description becomes system prompts, tool definitions and examples. Discernment becomes automated tests of model output, called **evaluations** (see [[evals]]), plus monitoring. Diligence becomes guardrails, privacy reviews and telling users when they are talking to AI.

### How you will use this

- Before opening a chat, ask: can I describe what "done" looks like, and could I check the result faster than doing it myself?
- When a reply is generic, add product, process and performance details rather than giving up.
- When a reply is wrong, say exactly what is wrong and what you want instead. "Make it better" wastes a round.
- Before sharing, verify numbers, names and quotes, and disclose AI help where your team, school or readers expect it.
- Before giving an AI agent access to email, files or customers, set limits and approval steps first. A sample check is fine for automation but not for agency.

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
