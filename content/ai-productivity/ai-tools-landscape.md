---
title: "The AI tools landscape"
summary: "A map of the AI tool categories an engineer actually uses: chat assistants, coding agents, IDE assistants, research tools, meeting and writing tools, automation, image and voice. What each is good at and how to pick."
parent: null
order: 10
level: beginner
tags: [ai-tools, productivity, claude]
updated: 2026-12-09
sources:
  - https://academy.claude.com/courses/claude-101
  - https://academy.claude.com/courses/ai-capabilities-and-limitations
  - https://academy.claude.com/courses/ai-fluency-framework-foundations
  - https://platform.claude.com/docs/en/about-claude/models/overview
---

## TL;DR

There are dozens of AI products, but they fall into a small number of **categories** defined by what the tool can touch (your chat only, your editor, your whole repo, the web, your calendar) and how much it does on its own. Pick the category first, then the product. For most engineers the useful stack is one general chat assistant, one coding tool, one research tool and a few automations. Product names and prices change monthly; categories do not. This is a snapshot as of December 2026.

## Explained simply

### The problem, before any jargon

Every week another AI product launches, each claiming to be the one you need. If you try to keep up with brand names, you end up with six subscriptions, half-learned habits in each, and no clear idea which tool to open for a given job. Worse, you may hand a tool far more power than the task needs (letting it send emails when you only wanted a draft) or far less (pasting files one at a time into a chat window when a tool could read the whole project).

The way out is to stop sorting by brand and start sorting by **what a tool can see and do**. Almost every product is the same kind of engine wrapped in a different shell, and the shell is what matters for your choice. The product list below is a snapshot as of December 2026; the categories change much more slowly.

### The picture to keep in your head

Think of AI tools as helpers you hire, all with the same well-read brain but different job descriptions.

- The brain is a **large language model (LLM)**: a program trained on huge amounts of text that predicts and generates text, code and, increasingly, images and audio. Claude, GPT and Gemini models are LLMs.
- The job description is the **harness**: the app around the model that decides three things:
  - **Context**: what the helper can see. Only what you say in the room? Your files? Your whole code repository? The web? Your email?
  - **Action**: what the helper can do. Only talk back, or also edit files, run commands, browse and send messages?
  - **Autonomy**: how long the helper works before checking with you. After every sentence, or for an hour on its own?

With that picture, the main categories become easy to name:

- A **chat assistant** (Claude, ChatGPT, Gemini) is a colleague in a meeting room: sees only what you bring, answers turn by turn. An **assistant** in general is anything you drive one turn at a time.
- An **IDE assistant** (GitHub Copilot, JetBrains AI) sits over your shoulder in the code editor (the IDE) and suggests the next lines as you type, called **inline completion**.
- A **coding agent** (Claude Code, Codex CLI, Cursor's agent) is a contractor given access to the repository. An **agent** is a tool that loops: it picks a step, uses a **tool** (read a file, run tests, search), looks at the result, and continues until the job is done.
- A **research tool** (deep research modes, Perplexity, NotebookLM) is a librarian who reads twenty sources and hands back a summary with citations.
- An **automation** (Zapier, Make, n8n) is a conveyor belt: when a trigger happens, the same steps run, often with an LLM step in the middle to classify or draft.
- Meeting, writing, image, voice and spreadsheet tools are specialists for one kind of material.

Two more words you will see: **copilot** is mostly marketing for an assistant built into another product, and **MCP (Model Context Protocol)** is an open standard for plugging extra tools and data sources into AI apps, which widens a helper's context and actions.

### Step by step: choosing a tool for one real task

Task: "Rename a function that is used in 40 files and update the tests."

1. **Context question.** What must the helper see? All 40 files plus the tests, so the whole repository. A chat assistant only sees what you paste, so it is out. Inline completion only sees the open file, so it is out.
2. **Action question.** What must it do? Edit files and run the test suite to confirm nothing broke. That needs a tool that can act, which means a coding agent (in the terminal or an agentic editor).
3. **Autonomy question.** How much freedom? The change is reversible if it happens on a separate git branch: you can throw the branch away. So medium autonomy is fine: let it run, then review.
4. **Set the safety net.** Create a new branch, tell the agent to run the existing tests, and read the diff before merging.
5. **Verify the result.** Tests pass and the diff only touches the expected call sites.

Compare a second task, "explain what this error message means": context is one pasted message, action is a text reply, autonomy is one turn. A chat assistant is the right tool, and a coding agent would be overkill.

### Matching freedom to risk

The rule that holds across every brand: **match autonomy to reversibility**. Let a tool run freely when you can undo its work (a branch, a sandbox, a draft) and keep a human approval step when you cannot (sending email, deploying, deleting, spending money). You would not give a new contractor production keys on day one; the same goes for agents. Widen trust after the work has earned it.

Two related habits:

- For factual work, prefer tools that **cite or show their work**. All LLMs can **hallucinate**, meaning state false things confidently, so you want a source you can click.
- Before pasting anything from work, check the plan's **data policy**: does it train on your data, where is it stored, and is the tool approved by your employer?

### A sensible starting stack

For most engineers, a small stack covers almost everything:

- one general chat assistant for thinking, drafting and explaining;
- one coding tool (IDE completion for typing speed, a coding agent for multi-file work);
- one research tool for cited answers;
- a few automations for chores that repeat every week.

Depth with two or three tools beats shallow use of ten, because prompting, context and review habits are what actually make you faster.

### When you will meet this

- You are about to subscribe to something new: ask the three questions (context, action, autonomy) and see if a tool you already have covers it.
- A tool asks for access to your email, calendar or repository: decide how reversible its actions are before saying yes.
- A chat answer contains a fact you will act on: switch to a research tool or check a source.
- You keep pasting files into a chat one by one: that is a sign the job belongs to a coding agent.
- Your team debates brands: reframe it as a category choice, then trial the candidates on your own tasks for a week.

## Core idea

### Why categories matter more than brands

A new "AI tool" launches every week, and most are one of a handful of shapes wrapped around the same underlying **large language models (LLMs)**: programs trained on huge amounts of text that predict and generate text, code and, increasingly, images and audio. What differs is the **harness**: the app around the model that decides what the model can see (context), what it can do (tools) and how much it does without asking (autonomy).

Three questions classify any tool:

1. **Context**: what does it see? Only what you paste, or your files, your repo, the web, your email?
2. **Action**: can it only reply with text, or can it edit files, run commands, browse and send messages?
3. **Autonomy**: does it wait for you after every step, or run for minutes or hours on its own?

Related vocabulary you will see everywhere:

- **Assistant**: a conversational tool you drive turn by turn.
- **Agent**: a tool that loops: it decides a step, uses a **tool** (read a file, run a test, search the web), looks at the result and continues until done. See [[ai-engineering/agents]] for how they work inside.
- **Copilot**: marketing word for an assistant embedded in another product (editor, spreadsheet, email).
- **MCP (Model Context Protocol)**: an open standard for plugging tools and data sources into AI apps. See [[ai-engineering/mcp]].

### The categories

```mermaid
flowchart TD
  A["What do I need?"] --> B{"Mostly thinking<br/>and writing?"}
  B -->|yes| C["Chat assistant"]
  B -->|no| D{"Code in a repo?"}
  D -->|yes| E["Coding tools"]
  D -->|no| F{"Facts from many sources?"}
  F -->|yes| G["Research tools"]
  F -->|no| H{"Repeating the same steps?"}
  H -->|yes| I["Automation"]
  H -->|no| J["Meeting, writing,<br/>image, voice tools"]
```

#### 1. General chat assistants

Examples: Claude (claude.ai and apps), ChatGPT, Gemini, Microsoft Copilot, Perplexity (search-first), Grok, Meta AI.

- **What it is**: a chat window backed by a frontier model, usually with file upload, web search, image input and a "projects" or "memory" feature for persistent context.
- **Good at**: explaining concepts, brainstorming, drafting and editing text, summarising documents, reasoning through a design, translating between languages and formats, small code snippets.
- **Weak at**: anything that needs your live repo or systems, up-to-the-minute facts without search, exact arithmetic over big data (use code execution), and long multi-step edits across many files.
- **Use when**: you are thinking, not building. This is the default entry point. See [[choosing-models]] and [[context-projects-memory]].

#### 2. IDE assistants (inline completion and editor chat)

Examples: GitHub Copilot, JetBrains AI Assistant, Gemini Code Assist, Amazon Q Developer, Tabnine, Codeium-family tools.

- **What it is**: a plugin in your editor that suggests the next lines as you type (**inline completion**, sometimes called "tab completion") and offers a side chat that sees the open file.
- **Good at**: boilerplate, repetitive patterns, unit test scaffolds, remembering syntax, small refactors inside one file.
- **Weak at**: changes spanning many files, understanding unwritten team conventions.
- **Use when**: you are writing code by hand and want speed without changing your workflow.

#### 3. Coding agents

Subtypes (covered in depth in [[ai-coding-tools-compared]]):

- **Agentic IDEs**: editors rebuilt around an agent (Cursor, Windsurf, Zed's agent panel, VS Code agent mode).
- **Terminal agents**: run in your shell with access to your repo and commands (Claude Code, OpenAI Codex CLI, Gemini CLI, Aider, OpenCode).
- **Cloud or background agents**: run in a remote sandbox on a task you assign, then open a pull request (Codex cloud, Claude Code on the web, Copilot coding agent, Devin, Jules).
- **Review bots**: comment on pull requests automatically.

Good at: multi-file features, bug hunts, migrations, writing tests, exploring unfamiliar code. Weak at: vague requirements, taste, and anything not verifiable by tests. Use when: the work is bigger than a function and you can check the result.

#### 4. Research and knowledge tools

Examples: Perplexity, ChatGPT and Claude "deep research" modes, Gemini Deep Research, NotebookLM (source-grounded notebooks), Elicit and Consensus (papers), Context7-style documentation lookups via MCP.

- **What it is**: tools that search many sources, read them and return a cited synthesis.
- **Good at**: surveys, comparisons, literature or vendor scans, grounding answers in sources you can click.
- **Weak at**: paywalled or very recent material, source quality judgement (they can cite weak sources confidently).
- **Use when**: you need a broad answer with citations. Workflow in [[ai-research-workflows]].

#### 5. Writing and communication tools

Examples: the chat assistants themselves, Grammarly, Notion AI, Google Docs and Microsoft 365 Copilot, DeepL (translation), Wordtune.

Good at: tone, structure, concision, translation, first drafts of emails, docs and pull request descriptions. Weak at: your specific facts, your voice unless you supply samples. See [[ai-writing-communication]].

#### 6. Meeting and voice tools

Examples: Otter, Fireflies, Granola, Zoom and Teams built-in AI, Google Meet notes, Whisper-based transcription, voice modes in Claude, ChatGPT and Gemini, dictation tools.

Good at: transcripts, action items, searchable meeting memory, hands-free brainstorming. Weak at: names and jargon (check them), consent: always tell attendees you are recording.

#### 7. Automation and workflow tools

Examples: Zapier, Make, n8n (self-hostable), Power Automate, Pipedream, GitHub Actions with AI steps, and agent platforms that run scheduled tasks.

- **What it is**: trigger-action pipelines (when X happens, do Y) with an LLM step in the middle for classifying, extracting or drafting.
- **Use when**: the same task repeats weekly. See [[ai-automation-workflows]].

#### 8. Image, video and design tools

Examples: Midjourney, DALL-E and GPT-image models, Imagen, Flux, Stable Diffusion (open weights), Adobe Firefly, Canva AI, Runway, Veo and Sora-style video models, Figma AI and v0 for UI.

Good at: diagrams, mockups, thumbnails, quick visual variety. Weak at: exact text in images (improving), precise technical diagrams (use Mermaid or draw.io for those).

#### 9. Data and spreadsheet tools

Examples: Excel and Sheets copilots, Julius, ChatGPT and Claude analysis modes (code execution), Hex, Databricks and Snowflake assistants. See [[ai-data-analysis]].

#### 10. Build-your-own (for engineers)

APIs, SDKs, agent frameworks and MCP servers let you embed models in your own products. That is the builder track: [[ai-engineering/claude-api]] and [[ai-engineering/ai-fundamentals]]. This roadmap is the user track.

### How to pick

| Need | Category | Start with | Cost shape |
| --- | --- | --- | --- |
| Think, draft, explain | Chat assistant | Any frontier chat app | Free tier, then roughly monthly subscription |
| Faster typing in my editor | IDE assistant | Copilot or your IDE vendor's | Monthly seat |
| Build a feature across files | Coding agent | Terminal or agentic IDE | Subscription or usage-based tokens |
| Cited survey | Research tool | Deep research mode | Often metered monthly quota |
| Repeating chore | Automation | n8n, Zapier, Make | Free to tiered by runs |
| Meeting notes | Meeting tool | Built into your call app | Often included |
| Diagram or mockup | Image/design | Canva, Figma, image model | Free to subscription |

Selection rules that hold across brands:

1. **Match autonomy to reversibility.** Let agents run freely on things you can undo (a git branch) and keep a human approval step on things you cannot (sending email, deploying, spending money).
2. **Prefer tools that cite or show their work** for factual tasks.
3. **Standardise on few tools.** Depth with two tools beats shallow use of ten.
4. **Check data policy** before pasting anything work-related: does the plan train on your data, where is it stored? See [[ai-safety-privacy-users]].
5. **Trial on your own tasks** for a week, not on benchmarks. See [[choosing-models]].

## Example

### Example 1: a week of an engineer using four categories

| Task | Tool category | Prompt or setup | Outcome to verify |
| --- | --- | --- | --- |
| Understand an unfamiliar library | Research tool | "Compare libraries A and B for retry handling, cite docs" | Open the cited docs and confirm version |
| Draft a design doc | Chat assistant | Paste notes, ask for structure and open questions | Facts and numbers are yours |
| Add pagination to an endpoint | Terminal coding agent | Spec plus "run existing tests" | Tests pass, diff is small |
| Weekly status email | Automation | Calendar plus tickets summary into a draft | You read before sending |

### Example 2: picking with the three questions

Task: "Rename a function used in 40 files and update tests."

- Context needed: the whole repo. Chat assistant: no. IDE completion: no.
- Action needed: edit files, run tests. Needs a coding agent (terminal or agentic IDE).
- Autonomy: medium, on a git branch so it is reversible.

Result: use a coding agent on a new branch, review the diff.

### Example 3: a minimal tool inventory file

Keep a short note so you stop re-deciding:

```markdown
# My AI stack (reviewed 2026-12-08)
- Thinking and drafting: Claude chat, project "work-notes"
- Coding: terminal agent for features, IDE completion for typing
- Research: deep research mode, always open 2 cited sources
- Automation: weekly digest in n8n
- Rule: no customer data in any consumer plan; use the company-approved tool
- Review date: first Monday of each quarter
```

## Pitfalls

- **Tool hopping.** Switching products weekly means you never learn prompting, context and review habits that transfer. Pick, use for a month, then evaluate.
- **Confusing the brand with the model.** A product may let you choose among several models, and the same model may power several products. Evaluate both the harness and the model.
- **Trusting fluent text.** All LLMs can **hallucinate** (state false things confidently). The more factual the task, the more you need citations or checks. See [[reviewing-ai-code]].
- **Autonomy without a safety net.** Agents that can run commands, send messages or spend money need sandboxes, branches and approvals.
- **Pasting sensitive data into consumer tools.** Check your employer's policy and the plan's data controls first.
- **Buying for features you do not use.** Seat price times team size adds up; measure actual use.
- **Assuming free tiers last.** Limits and models change; keep your workflows portable (prompts in a text file, not locked in one UI).

> **Note:** Everything product-specific here is a December 2026 snapshot. Categories are stable; product lists, prices and model names are not. Re-check official pages before paying.

## Revision questions

<details>
<summary>How would you classify an AI tool in a few questions?</summary>

Ask what context it sees (pasted text, files, repo, web, accounts), what actions it can take (text only versus edit, run, browse, send) and how autonomous it is (turn by turn versus long-running loop). Those three answers place it in a category and indicate the risk.

</details>

<details>
<summary>What is the difference between an assistant and an agent?</summary>

An assistant answers one turn at a time. An agent runs a loop: choose a step, call a tool, observe the result and continue until the goal is met or it needs input. Agents are more powerful and need more guardrails.

</details>

<details>
<summary>When should you use a coding agent instead of IDE autocomplete?</summary>

When the change spans several files or needs running tests and commands, such as a rename, migration or feature. Autocomplete suits line-by-line typing within one file.

</details>

<details>
<summary>Why prefer a research tool over a plain chat answer for factual questions?</summary>

Research tools search, read sources and cite them, so you can verify claims. A plain chat answer comes from training data, may be outdated and can be wrongly confident.

</details>

<details>
<summary>How do you decide how much autonomy to grant an AI tool?</summary>

Tie it to reversibility and blast radius. Allow free runs where you can roll back (a branch, a sandbox, a draft) and require approval for irreversible actions (deploy, send, delete, spend).

</details>

<details>
<summary>Why evaluate tools on your own tasks rather than public benchmarks?</summary>

Benchmarks measure generic tasks; your codebase, writing style and constraints differ. A one-week trial with real tasks and a simple pass/fail record shows which tool saves you time.

</details>

## Related

- [[choosing-models]] for picking model tier and mode within a tool
- [[prompting-everyday-work]] for getting better output from any of these tools
- [[ai-coding-tools-compared]] for the coding category in detail
- [[ai-safety-privacy-users]] for what is safe to paste
- [[ai-engineering/ai-fluency]] for the 4D framework on delegating to AI
- [[ai-engineering/claude-apps]] for the Claude app surfaces
- [[ai-engineering/ai-fundamentals]] for how models work under the hood
