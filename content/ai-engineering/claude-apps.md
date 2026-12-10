---
title: "Claude apps: chat, projects and Cowork"
summary: "Using Claude day to day: the three shapes of work (chat, hand-off to Cowork, Claude Code), projects for reusable context, artifacts for shareable outputs, connectors, research and scheduled tasks, and safe habits when Claude acts for you."
parent: null
order: 100
level: beginner
tags: [tools]
updated: 2026-12-09
sources:
  - https://academy.claude.com/courses/claude-101
  - https://academy.claude.com/courses/introduction-to-claude-cowork
  - https://academy.claude.com/courses/claude-101/claude-desktop-app-chat-cowork-code
  - https://academy.claude.com/courses/claude-101/introduction-to-projects
  - https://academy.claude.com/courses/claude-101/creating-with-artifacts
  - https://academy.claude.com/courses/claude-101/connecting-your-tools
  - https://academy.claude.com/courses/claude-101/research-mode-for-deep-dives
  - https://support.claude.com/en/articles/9517075-what-are-projects
  - https://claude.com/product/cowork
---

## TL;DR

The Claude apps (web at claude.ai, desktop and mobile) support three **shapes of work**: **chatting** turn by turn when the thinking happens in the exchange, **handing work off** to **Cowork** when you want a finished multi-step deliverable, and **building software** with **Claude Code**. Around them sit features that give Claude context and reach: **projects** (reusable files and instructions), **artifacts** (shareable docs, decks, designs and apps), **connectors** (your email, drive, chat and other tools), **Research** (multi-source investigation with citations) and **scheduled tasks**. Pick the shape that fits the task, give standing context once, and keep approvals on for actions that matter.

## Explained simply

### The problem, before any jargon

Most people start with Claude the same way: one chat box, one question at a time. That works for quick questions. It breaks down in three familiar ways. You paste the same background (your style guide, your team's product names) into every new chat. You copy text out of your email or drive by hand, because Claude cannot see them. And for a job with ten steps, such as "pull this week's tickets, read the team channel, write the status report, save it in the right folder", you end up feeding Claude one step at a time and doing the stitching yourself.

The Claude apps (web at claude.ai, desktop and mobile) have features for each of these problems. The skill this topic teaches is not memorising menus. It is recognising what kind of task is in front of you and picking the matching way of working.

### The picture to keep in your head

Think of Claude as a capable new colleague who has just joined your team. There are different ways to work with a colleague, and each maps onto a feature.

- **Chat** is talking at their desk. You ask, read the answer, and your next question depends on it. This is the **turn by turn** shape of work.
- A **project** is a shared folder plus a sticky note on their monitor. The folder holds reference files (**project knowledge**); the sticky note holds standing rules such as "always use this template" (**project instructions**). Every chat inside the project starts with both, so you stop repeating yourself.
- An **artifact** is a document they hand you that stays editable: a doc, slide deck, chart, diagram or small app that opens in its own panel and can be shared by link.
- **Connectors** are the logins you gave the colleague so they can look things up in your email, calendar, drive, chat or tracker themselves. They are built on the **Model Context Protocol (MCP)**, an open standard for plugging AI apps into other tools, and they only see what your account can see.
- **Cowork** is giving the colleague a whole job: "put together the Friday report from the tracker and the team channel, save it in the team folder, and check with me before you email anyone." Then you go back to your own work. This is the **hand-off** shape of work: you describe the outcome, Claude plans and works through many steps, and you review the result.
- **Claude Code** is the colleague who sits with the engineers and works directly inside a codebase. This is the **building software** shape.

Two more pieces fit the same picture. **Research** is asking the colleague to spend several minutes investigating a question across many sources and come back with a cited report. A **skill** is a written procedure you hand them once ("this is how we format board reports") that they follow whenever it is relevant.

Where the analogy breaks: a real colleague remembers yesterday's conversation. Chats inside a project do not see each other's messages. Anything that must carry over has to live in project knowledge or instructions.

### Step by step: one person's week

Priya runs customer communications for a small software company. Here is how she sorts four tasks.

1. **Monday, a quick rewrite.** She wants a gentler wording for a reply to an annoyed customer. Each version changes what she asks next ("shorter", "less apologetic"). That is turn by turn: a plain chat.
2. **Monday, a proposal for her manager.** She pastes rough notes and asks: "Turn these into a one-page doc titled *Faster onboarding* with sections Problem, Root causes, Proposal, Expected impact, Next steps." Because she asked for a deliverable rather than just content, an artifact opens beside the chat. She comments on the "Expected impact" section ("we have no data; phrase it as a target") and Claude revises just that part. She shares the doc by link.
3. **Tuesday, the weekly customer update.** She writes this every week and always pastes the same glossary and old examples. So she creates a project called "Weekly product updates", uploads the glossary and last quarter's updates as knowledge, and writes instructions: group items under New, Improved and Fixed, one plain sentence each, under 200 words, and put unclear items under "Needs review" instead of guessing. From now on, every new chat in the project starts with that context, and she only pastes the raw release notes.
4. **Friday, the team status report.** It needs the tracker, the team chat channel and last week's report, and it ends in a file. That is a hand-off. In Cowork on the desktop app she connects the tracker and chat (connectors), picks a working folder, and describes the outcome, adding "do not post or email it anywhere". Claude asks one clarifying question ("count tickets moved to QA as shipped?"), shows a plan, does the work and saves the file. After checking the first run, she saves it as a **scheduled task** so a fresh report appears every Friday for her to review and send.

| Task | Signal | Shape and feature |
| --- | --- | --- |
| Rewrite a reply | Next question depends on the answer | Chat |
| One-off proposal | A deliverable to keep and share | Chat producing an artifact |
| Weekly customer update | Same context every time | Project |
| Friday status report | Many steps, several tools, ends in a file, recurs | Cowork hand-off, scheduled |

### Staying in control when Claude acts

A hand-off means Claude does things, not just says things. Cowork shows its plan first, by default asks before consequential actions (sending, deleting, sharing), and you can steer at any point. Priya's instruction "do not post or email it anywhere" is the kind of guard you add deliberately, especially for a scheduled task that runs while nobody is watching. Connect only the tools a task needs, and only install connectors, skills and plugins from sources you trust, because a connector can read your data and sometimes act on it.

### Where each runs

The web app covers chat, projects and artifacts. The desktop app (macOS and Windows) adds access to local folders, desktop extensions, Cowork on your own files and a Code tab. The mobile apps suit quick questions, voice and checking on running tasks. As of late 2026 many of these features depend on your plan, and on Team and Enterprise plans an admin may need to switch them on, so check the Help Center for what you have.

### How you will use this

- If you paste the same background twice, make a project.
- If you want something to keep, edit and share, ask for the deliverable by name ("a one-page doc", "a deck") so you get an artifact.
- If a task has several steps, spans tools, ends in files or repeats, describe the outcome and hand it off.
- If you need a multi-source answer with citations, use Research; for one quick fact, web search is enough.
- Keep approvals on for anything that leaves your desk, and check cited sources before acting on a Research report.

## Core idea

### Where Claude runs

| Surface | Best for |
| --- | --- |
| **Web (claude.ai)** | Chat from any browser, projects, artifacts |
| **Desktop app** (macOS, Windows) | Everything on web, plus local folders, desktop extensions, Cowork on your files, the Code tab |
| **Mobile apps** | Quick questions, voice, checking on tasks while away |

Features and plan availability change often, and Team and Enterprise admins can turn features on or off for their organisation. This page describes the product as Anthropic's Claude 101 and Cowork courses present it in late 2026; check the Help Center for your plan.

### The three shapes of work

Anthropic's Claude 101 course frames desktop work as three shapes. Recognising the shape is the key skill.

| Shape | You... | Claude... | Lives in |
| --- | --- | --- | --- |
| **Turn by turn** | Ask, read, steer, ask again | Answers each message | Chat |
| **Hand-off** | Describe an outcome and review the plan and result | Plans, uses files and tools across many steps, delivers finished work | Cowork |
| **Building software** | Work on a codebase | Reads, edits and tests code, runs commands | Claude Code (Code tab, terminal, IDE) |

Use **chat** when the answer changes what you ask next: brainstorming, drafting, explaining a screenshot, quick rewrites. Use a **hand-off** when the task has several steps you would normally do in sequence, spans several tools, should produce files saved where you need them, or should run on a schedule. Depending on your app version, Cowork is either its own mode next to Chat, or you simply describe a multi-step task in any conversation and Claude runs it as a hand-off.

```mermaid
flowchart TD
  T["Task in front of you"] --> Q1{"Writing or changing code in a repo?"}
  Q1 -->|yes| CC["Claude Code"]
  Q1 -->|no| Q2{"Multi-step, spans tools, ends in files, or recurring?"}
  Q2 -->|yes| CW["Hand off to Cowork"]
  Q2 -->|no| CH["Chat turn by turn"]
  CH --> Q3{"Need standing context?"}
  CW --> Q3
  Q3 -->|yes| PR["Use a project"]
```

### Projects: reusable context

A **project** is a workspace with its own chats, **project knowledge** (uploaded files) and **project instructions** (standing guidance applied to every chat in it). It saves you from re-uploading the same style guide or re-explaining the same background.

- **Knowledge**: upload PDFs, documents, CSVs, text and more, or add files from a connected Google Drive. Every chat in the project can draw on them. When the knowledge grows beyond what fits in the context window, the project switches to searching its files and pulling in only the relevant parts (retrieval, see [[rag]]).
- **Instructions**: context, process, tone and requirements, much like a system prompt for the project (see [[system-prompts]]). Example: "When I upload a meeting transcript, produce a summary in this template."
- **Chats are separate**: one chat in a project does not see another chat's messages; shared knowledge must be added to the project.
- **Sharing**: on Team and Enterprise plans, projects can be shared with colleagues with view or edit permissions.

Good habits: one project per ongoing workstream, descriptive file names (Claude uses them to find the right file), and keeping knowledge current, since outdated files produce outdated answers.

### Artifacts: outputs you keep and share

An **artifact** is a standalone output that opens in its own panel next to the conversation: a document, slide deck, design, chart, diagram, small interactive app or code. Artifacts are saved in an Artifacts tab, keep being editable, and can be shared by link. Claude 101 describes dedicated experiences for living documents, slide decks and visual designs, where you can edit directly, comment on a specific part for Claude to change, or just ask in the chat. Artifacts are different from **file creation**, where Claude produces a downloadable Word, Excel, PowerPoint or PDF file.

Tip: ask for the *deliverable*, not just content. "Summarise our Q3 results" gets a chat reply; "Turn our Q3 results into a one-page doc for the leadership team" gets an artifact you can share.

### Connectors: reaching your tools

A **connector** gives Claude access to a tool where your work lives, such as email, calendar, cloud drives, chat, project trackers or a CRM. Connectors are built on the **Model Context Protocol (MCP)**, an open standard for connecting AI apps to external systems (see [[mcp]]). Two kinds exist:

- **Web connectors** for cloud services, set up by signing in and granting permissions;
- **Desktop extensions** that run locally through the desktop app, for local files and applications.

Claude can only see data your account can see, permissions are scoped per connector, and you can disconnect at any time. On Team and Enterprise plans, an organisation owner typically has to enable a connector first. Only install connectors from sources you trust: a connector can read your data and sometimes act on it.

### Research and web search

**Web search** fetches current information for a quick fact. **Research** is a longer, agentic mode on paid plans: Claude plans the investigation, runs many searches that build on each other (across the web and your connected tools), and returns a report with citations, typically taking several minutes. Use it for comparisons, market or vendor analysis and briefings; use plain chat or more thinking for problems that need reasoning rather than information.

### Cowork: handing off whole tasks

**Cowork** is Claude working through a task on your behalf, in your environment. You point it at a folder or project, connect the apps it needs, and describe the outcome. Claude asks clarifying questions, shows a plan, works through the steps and delivers finished work. Capabilities described in the Cowork course include:

| Capability | What it gives you |
| --- | --- |
| **Folder access** (desktop) | Reads files in a folder you choose and saves outputs back there |
| **Connectors** | Pulls context from several tools in one run |
| **Scheduled tasks** | Runs a task on a cadence, such as a Monday briefing |
| **Subagents** | Splits big jobs into parallel workers and merges the result |
| **Projects and global instructions** | Standing context for recurring work |
| **Skills and plugins** | Reusable instructions and bundles of skills and connectors for a role or process |
| **Claude in Chrome** | Works on websites that have no connector |
| **Computer use** | Operates desktop apps when nothing else fits, asking permission per app |

You stay in control: Claude shows its plan, by default asks before consequential actions (sending, deleting, sharing), and you can steer at any time. Cowork is available on paid plans, with details varying by plan and organisation settings.

```mermaid
sequenceDiagram
  participant You
  participant Cowork
  participant Tools as Files and connectors
  You->>Cowork: Describe the outcome
  Cowork->>You: Clarifying questions
  You->>Cowork: Answers
  Cowork->>You: Plan
  You->>Cowork: Approve or adjust
  Cowork->>Tools: Read, analyse, draft
  Cowork->>You: Ask before sending or deleting
  You->>Cowork: Approve
  Cowork->>You: Finished deliverable
```

### Skills

A **skill** is a packaged set of instructions (and optionally scripts or templates) that teaches Claude a specific workflow, such as your report format or brand guidelines, and is loaded when relevant. Skills turn a process you keep explaining into something Claude applies automatically; see [[agent-skills]] for how they work under the hood.

## Example

These are worked scenarios to try in the Claude apps. They build from a single chat to a scheduled hand-off. Exact menus vary by app version and plan.

### 1. A chat that becomes an artifact

In a normal chat, paste rough notes and ask for a deliverable:

```text
<notes>
- onboarding takes 3 weeks, should be 1
- laptops arrive late (IT orders after start date)
- no buddy system, new hires don't know who to ask
- docs scattered across 4 wikis
</notes>

Turn these notes into a one-page proposal doc for my manager titled
"Faster onboarding". Sections: Problem, Root causes, Proposal (3 changes),
Expected impact, Next steps. Plain, factual tone. Create it as a doc I can share.
```

Expected result:

```text
An artifact opens beside the chat with the five sections filled in, for example:
Proposal: 1) IT orders equipment when the offer is signed, 2) assign a buddy
for the first month, 3) one onboarding page linking the essential docs.
You can edit text directly, comment on a section for Claude to revise,
and share the doc by link.
```

Follow up in the chat with specific discernment, such as "Expected impact claims 1 week but we have no data; rephrase as a target and add how we will measure it."

### 2. A project for recurring work

Create a project called "Weekly product updates". Upload last quarter's updates as examples and the product glossary as knowledge, then add instructions:

```text
This project produces the weekly product update email for customers.

Context: our customers are small accounting firms; many are not technical.
Process: when I paste raw release notes, (1) drop internal-only items,
(2) group the rest under New, Improved and Fixed, (3) explain each in one
plain sentence about the benefit, using terms from the glossary file.
Style: match the tone of the example updates in project knowledge. Under
200 words. End with a link placeholder [CHANGELOG_URL].
If an item's customer impact is unclear, list it under "Needs review" at
the end instead of guessing.
```

Every new chat in the project now starts with this context. Expected result when you paste raw release notes in a new chat:

```text
New
- Bank feeds now import every 2 hours instead of daily, so balances stay current.
Improved
- Invoice PDFs load faster for clients with long histories.
Fixed
- VAT totals no longer round incorrectly on multi-currency invoices.
Needs review
- "Refactor ledger service": no customer-facing change identified.
[CHANGELOG_URL]
```

### 3. A Cowork hand-off on a schedule

In Cowork (desktop app, paid plan), connect your project tracker and team chat, choose a working folder such as `Documents/Status`, and describe the outcome:

```text
Every Friday at 15:00, prepare the team status report.

Sources: tickets closed or moved this week in the "Payments" project of our
tracker, and messages in the #payments-team channel since Monday.
Output: a doc saved as Status/YYYY-MM-DD-payments.docx with sections
Shipped, In progress, Blocked (with owner), Decisions made.
Use last week's report in the folder as the format reference.
Do not post or email it anywhere: I will review and send it myself.
If a ticket's status is ambiguous, list it under "Check" instead of guessing.
```

Expected flow:

```text
1. Claude asks a clarifying question, e.g. "Include tickets moved to QA as shipped?"
2. It shows a plan: read tracker, read channel, compare with last report, draft, save.
3. On the first run you watch it work, then review the saved file.
4. You save it as a scheduled task; each Friday a new report appears in Status/
   for you to check and send.
```

Diligence check: the task cannot send anything on its own, ambiguous items are surfaced rather than guessed, and you review before anything leaves your desk.

## Pitfalls

- **Using chat for hand-off work.** Feeding a multi-step task in one question at a time is slow. If it spans tools, ends in files or recurs, describe the outcome and hand it off.
- **Re-explaining context every chat.** If you keep pasting the same background or style guide, make a project with knowledge and instructions.
- **Stale project knowledge.** Old files lead to old answers. Review and replace project files when things change, and name files descriptively.
- **Assuming chats in a project share memory.** Each chat is separate; put shared facts in project knowledge or instructions.
- **Over-granting access.** Connect only the tools a task needs, review each connector's permissions, and only install connectors, skills and plugins from trusted sources.
- **Turning off approvals for consequential actions.** Keep Claude asking before it sends, deletes or shares, especially for scheduled tasks that run while you are away.
- **Trusting Research reports without checking.** Citations make checking easy; use them for the claims you will act on.
- **Putting sensitive data where it does not belong.** Follow your organisation's rules on which data may go into which tools and plans.

> **Note:** Match the tool to the shape of the work: chat to think, hand-offs to get finished deliverables, projects for context you reuse, and approvals on for anything that leaves your desk.

## Revision questions

<details>
<summary>What are the three shapes of work in the Claude desktop app, and when do you use each?</summary>

Turn by turn in Chat, when the thinking happens in the exchange and each answer shapes the next question; handing work off to Cowork, for multi-step tasks that span tools, end in finished files or run on a schedule; and building software with Claude Code, for working in a codebase.

</details>

<details>
<summary>What do project knowledge and project instructions each do?</summary>

Project knowledge is the set of uploaded files every chat in the project can draw on, searched automatically when it grows large. Project instructions are standing guidance (context, process, tone, requirements) applied to every chat in the project, much like a system prompt.

</details>

<details>
<summary>What is a connector, and what protocol powers it?</summary>

A connector gives Claude access to a tool such as email, a drive or a tracker, so it can search, read and sometimes act there with your permissions. Connectors are built on the Model Context Protocol (MCP), an open standard for connecting AI applications to external systems.

</details>

<details>
<summary>What would happen if you set up a scheduled Cowork task with permission to email clients and no approval step?</summary>

It could send emails based on misread or incomplete data while you are not watching, and you would only find out afterwards. Keep approvals on for sending, or have the task save drafts for you to review and send.

</details>

<details>
<summary>When would you use Research instead of a normal chat with web search?</summary>

When you need a thorough, multi-source investigation with citations, such as comparing vendors or preparing a market briefing. For a single quick fact, web search is faster; for pure reasoning without outside information, use chat with more thinking.

</details>

<details>
<summary>Practical task: write project instructions for a project that helps you study for an exam.</summary>

For example: "This project helps me prepare for the AWS Solutions Architect exam. The knowledge files are my notes and the official exam guide. When I name a topic, explain it simply, then give 3 exam-style multiple-choice questions, wait for my answers, and explain mistakes. Point out which exam guide domain each question covers. If my notes contradict the official guide, flag it."

</details>

## Related

- [[ai-fluency]]
- [[claude-code]]
- [[mcp]]
- [[agent-skills]]
- [[system-prompts]]
- [[human-agent-teams]]
