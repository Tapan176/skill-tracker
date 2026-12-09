---
title: "Giving AI context: projects, files, memory and instructions"
summary: "How to give an AI assistant the context it lacks: projects with knowledge files, custom instructions and styles, memory, attached files and repos, context hygiene, and what you should never share."
parent: prompting-everyday-work
order: 10
level: beginner
tags: [context, ai-tools, productivity]
updated: 2026-12-09
sources:
  - https://academy.claude.com/courses/claude-101/introduction-to-projects
  - https://academy.claude.com/tutorials/getting-started-with-claude
  - https://academy.claude.com/courses/claude-code-101/the-claude-md-file
  - https://support.claude.com/en/collections/9811618-projects
---

## TL;DR

A model only knows its training data plus whatever sits in its **context window** right now. Everything else (your codebase, your team's conventions, your preferences) must be supplied. Tools give you layers of standing context: custom instructions and styles, **projects** with knowledge files, **memory**, attached files and repo access. Give the right context, keep it clean, and never share what policy or common sense forbids.

## Explained simply

### The problem, before any jargon

An AI model knows two things: what it learned during training, and whatever is in front of it right now, in its **context window** (the text it can see at once: your messages, its replies, attached files and tool results). It does not know your codebase, your team's conventions, your preferences or what you decided last week. Between separate conversations it remembers nothing, unless a feature stores something for it.

When a fact is missing, the model does not say "I cannot see that". It guesses, and a confident guess is a **hallucination**. So "give the AI the right context" is the main way to improve results. The second half of the lesson is just as important: too much or stale context also hurts. Irrelevant files distract the model, cost more, and make quality drop as the window fills with noise (sometimes called **context rot**).

### The picture to keep in your head

Imagine you are briefing a consultant who has no memory between meetings. Each tool feature maps onto something you would do:

- **Custom instructions** are the sticky note on their desk about you: "backend engineer, assume I know the basics, lead with the answer". It applies to every meeting.
- A **project** is a folder you hand them for one client: standing instructions plus **knowledge files** (README, API spec, schema, decision records). Every chat inside the project starts with that folder open.
- **Memory** is the notebook they keep about you across meetings. You can read it and tear pages out of it. Stale pages (an old employer, a retired project) quietly distort answers, so review it.
- An **attachment** is a document you slide across the table for this meeting only.
- **Repo files** such as `CLAUDE.md` or `AGENTS.md` are the project folder for coding tools: build commands, architecture map, rules, loaded every session.

Context hygiene is the habit of not burying the consultant under a hundred irrelevant documents, and of starting a new meeting when the subject changes.

### Step by step: setting up a project and using it

Scenario: you work on a payments service (Python 3.12, FastAPI, Postgres 16) and want accurate answers about it.

1. **Create a project** named `payments-service`.
2. **Add knowledge files**: `README.md`, `openapi.yaml`, `schema.sql` and `ADR-012-idempotency.md` (a decision record, dated).
3. **Write short project instructions:** "Answer using the attached files and cite the file name. If the files do not cover it, say so before using general knowledge. Never invent endpoints. When proposing schema changes, include a reversible migration."
4. **Open a new chat inside the project** and ask: "Why does POST /refunds need an Idempotency-Key, and what happens on a replay?"
5. **The result:** an answer that cites `ADR-012-idempotency.md` and `openapi.yaml`, not a generic essay about idempotency, because the facts were in the window.
6. **Later, the chat gets long and muddled.** Ask: "Summarise this conversation as goal, decisions and why, constraints, open questions and current code state, under 300 words." Paste that summary as the first message of a fresh chat. Now the window holds only what matters.

Where the files are bigger than the window, many apps switch to **retrieval**: they search the files and insert only the relevant parts. That is why naming a specific file or section gets better answers than a vague question ([[ai-engineering/rag]]).

### Ways to put things in the window

- **Paste text**: exact, good for logs and short snippets. Quote the error, do not describe it ("it errors out" tells the model nothing).
- **Upload a file** (PDF, CSV, image): good for documents and screenshots; scanned PDFs may parse badly.
- **Repo access in a coding agent**: the agent searches and reads files itself. Watch out: it can also read secrets in the tree, so exclude `.env` files with ignore rules and permissions.
- **Connectors or MCP tools**: live data from Drive, Jira or GitHub. Their permissions are broad ([[ai-safety-privacy-users]]).
- **Web search**: current facts, with variable source quality.

A good repo instruction file is short (tens of lines): commands (install, test, lint), a small architecture map, conventions and a "do not" list (do not edit generated files, do not read `.env*`). A bloated file costs tokens every session and its important rules get lost ([[agentic-coding-workflow]]).

### Context hygiene, in seven habits

1. One task per chat. Start fresh when the topic changes.
2. Summarise and restart when a chat gets long.
3. Put stable facts in standing context and volatile facts in the message.
4. Quote, do not describe.
5. Delimit inputs with headings or tags so instructions and data do not blur.
6. Prune and date knowledge files. An outdated doc produces confident wrong answers.
7. State precedence: "If the file and my message disagree, trust my message." Conflicting instructions across account, project and message make results unpredictable.

### What not to share

Share the minimum needed. Never paste passwords, API keys, private keys, tokens or session cookies. Do not paste customer personal data, health or financial identifiers, confidential code or documents your employer has not approved for the tool, or anything under an NDA. Use placeholders such as `$API_KEY` and `customer_123`. Check whether your plan uses chats for training and what the retention is. Names and exact features differ across Claude, ChatGPT and Gemini and change often, so check the current help pages.

### How to spot it

- The answers are generic about your code: the model cannot see it. Supply files, errors and conventions.
- It confidently mentions things from an old project: check memory and stale knowledge files.
- A new chat knows nothing about yesterday: nothing stored it. Use a project or memory, or paste a summary.
- Quality drops late in a long chat: start fresh with a summary.
- You uploaded 40 files "just in case" and answers got vaguer: add only what answers the question.

## Core idea

### Why context decides quality

A model is stateless between conversations unless a feature stores something for it. Within a conversation, the **context window** holds your messages, its replies, attached files and tool results. If a fact is not in the window (or in the model's training), the model will guess. Guessing is where **hallucination** comes from. More relevant context means fewer guesses; more irrelevant context means distraction, higher cost and a risk of **context rot** (quality dropping as the window fills with stale or noisy text). Limits are covered in [[ai-engineering/tokens-context-windows]].

### The context layers

Think of context as layers from most permanent to most temporary.

```mermaid
flowchart TB
  A["Account level: preferences, styles, memory"] --> B["Project level: instructions and knowledge files"]
  B --> C["Conversation level: your messages and attachments"]
  C --> D["Turn level: the exact question"]
  E["Repo level in coding tools: CLAUDE.md, AGENTS.md, rules files"] --> C
```

| Layer | Examples | Lifetime | You control it by |
| --- | --- | --- | --- |
| Account preferences | Custom instructions, profile preferences | Every chat | Settings page |
| Style | Concise, formal, explanatory, or a custom style from samples | Chosen per chat or default | Style picker or sample upload |
| Memory | Facts the assistant saved from past chats | Until you delete | Memory settings, "remember this", delete entries |
| Project | Instructions plus knowledge files for one effort | Every chat in that project | Project settings |
| Conversation | Messages, attachments, tool results | One chat | Starting a new chat |
| Repo | `CLAUDE.md`, `AGENTS.md`, `.cursor/rules` | Every session in that repo | Commit to version control |

Names and exact features differ by product and change often, so check the current help pages (as of December 2026 the concepts below are common across Claude, ChatGPT and Gemini, with different labels).

### Custom instructions and styles

**Custom instructions** are standing text applied to every conversation: your role, stack, level and how you like answers. Good ones are short and behavioural.

```text
I am a backend engineer (Python, Postgres, AWS). Assume I know the basics.
Lead with the answer, then reasoning. Use code blocks. If a library API
changed between versions, tell me which version you assume. Say "I am not
sure" instead of guessing.
```

**Styles** (a feature in some apps) change tone and format, for example "concise" or "learning" or a style learned from sample writing you upload. Use instructions for who you are and styles for how it sounds.

### Projects and knowledge

A **project** is a workspace that bundles project instructions, uploaded **knowledge files** and a set of chats that all inherit them. Typical engineering projects:

- "Team handbook": architecture notes, glossary, coding standards, runbooks.
- "Interview prep": your resume, target job descriptions, your notes, a rubric.
- "One service": its README, API spec, schema, and a standing instruction like "answer only from these files; say when something is not covered".

When knowledge grows beyond the window, many apps switch to **retrieval** (searching the files and inserting relevant parts) instead of loading everything. Retrieval is why asking about a specific file name or section gets better results than a vague question. The builder-side explanation is in [[ai-engineering/rag]].

### Memory

**Memory** lets the assistant carry facts across chats (your stack, your preferences, your ongoing work). Two styles exist: automatic (the assistant decides what to save) and explicit (you say "remember that I use pnpm"). In both, review and prune what is stored; stale memory (an old employer, a retired project) quietly distorts answers. Incognito or temporary chats typically bypass memory. For agents with long-lived memory design see [[ai-engineering/agent-memory-context]].

### Attaching files, repos and tools

| Method | What happens | Good for | Watch out |
| --- | --- | --- | --- |
| Paste text | Exact text enters the window | Short logs, snippets | Truncation of huge pastes |
| Upload file (PDF, CSV, image) | Parsed to text or image input | Docs, data, screenshots | Scanned PDFs may parse poorly |
| Repo connection or local repo access (coding agents) | Agent searches and reads files itself | Real code questions | Agent may read secrets in the tree |
| Connectors or MCP tools | Live data from Drive, Jira, GitHub | Fresh facts | Permissions are broad; see [[ai-safety-privacy-users]] |
| Web search | Pulls current pages | Recent facts | Source quality varies |

For coding tools, repo-level instruction files are the equivalent of a project: `CLAUDE.md` for Claude Code, `AGENTS.md` (a cross-tool convention many agents read), and editor rule files. Contents that earn their place: build and test commands, architecture map, naming rules, things the agent must not touch. See [[agentic-coding-workflow]].

### Context hygiene

Hygiene means keeping the window small and relevant.

1. **One task per chat.** Start fresh when the topic changes; long chats accumulate contradictions.
2. **Summarise and restart.** When a chat gets long, ask for a summary of decisions and constraints, then paste it into a new chat.
3. **Put stable facts in standing context, volatile facts in the message.**
4. **Quote, do not describe.** Paste the error message, not "it errors out".
5. **Delimit inputs** with headings or tags so instructions and data do not blur.
6. **Prune files.** Outdated knowledge files make confident wrong answers. Date them.
7. **State precedence.** "If the file and my message disagree, trust my message."

### What not to share

Share the minimum needed. Do not paste: passwords, API keys, private keys, tokens, session cookies; customer personal data or health, financial and government identifiers; confidential source code or documents your employer has not approved for the tool; unreleased financials; anything covered by an NDA or regulation unless your organisation has an approved, contractually protected deployment. Replace real values with placeholders (`$API_KEY`, `customer_123`). Check whether your plan uses chats for training and what retention applies. More in [[ai-safety-privacy-users]].

## Example

### Example 1: a project setup for a service

Project name: `payments-service`. Knowledge files: `README.md`, `openapi.yaml`, `schema.sql`, `ADR-012-idempotency.md`.

```text
Project instructions:
You are helping on the payments-service (Python 3.12, FastAPI, Postgres 16).
Answer using the attached files; cite the file name. If the files do not
cover it, say so before using general knowledge. Never invent endpoints.
When proposing schema changes, include a reversible migration.
```

First message in a new chat inside the project: "Why does POST /refunds need an Idempotency-Key and what happens on a replay?" Expected: an answer citing `ADR-012-idempotency.md` and `openapi.yaml`, not a generic essay.

### Example 2: a repo instruction file

```markdown
# AGENTS.md
## Commands
- Install: `pnpm install`
- Test: `pnpm test --run` (must pass before finishing)
- Lint: `pnpm lint`
## Conventions
- TypeScript strict; no `any` without a comment.
- API handlers live in `src/routes`; business logic in `src/services`.
## Do not
- Edit files under `src/generated/`.
- Read or print `.env*` files.
```

Keep it short (tens of lines). A bloated file costs tokens every session and the useful rules get ignored.

### Example 3: summarise-and-restart

```text
Message to send when a chat has become long:
"Summarise this conversation as: (1) goal, (2) decisions made and why,
(3) constraints, (4) open questions, (5) the current code state. Under 300
words, so I can paste it into a new chat."
```

Paste the result as the first message in a fresh chat. Expected: a clean window with only the facts that matter.

## Pitfalls

- **Dumping everything**: 40 files uploaded "just in case" dilute attention and raise cost. Add only what answers the question.
- **Stale knowledge files**: an old architecture doc yields confident wrong answers. Date and prune files.
- **Forgotten memory entries**: outdated facts about your job or stack leak into answers. Review memory regularly.
- **Secrets in the repo tree**: a coding agent that can read the repo can read `.env`. Exclude it with ignore rules and permissions.
- **Assuming the model "learned" from your chat**: unless memory or a project stores it, a new chat knows nothing. Do not rely on being remembered.
- **Conflicting instructions** across account, project and message: the result is unpredictable. State precedence.
- **Sharing before checking policy**: your employer's AI policy may forbid the tool entirely for certain data.

> **Note:** The best context is specific, current and small. If you could not hand it to a new colleague on day one as the reading list, it probably does not belong in the window.

## Revision questions

<details>
<summary>Why does a model give generic answers about your codebase, and what fixes it?</summary>

It cannot see your code unless it is in the context window, so it guesses from common patterns. Supply the relevant files, error text and conventions, via paste, attachments, a project, or repo access in a coding agent.

</details>

<details>
<summary>What is the difference between custom instructions, a project and memory?</summary>

Custom instructions are standing text applied to all chats. A project bundles instructions and knowledge files for one effort and applies to chats inside it. Memory is facts the assistant stored from past conversations; it is editable and can be switched off.

</details>

<details>
<summary>What is context rot and how do you avoid it?</summary>

Answer quality degrades as a long conversation fills with stale, contradictory or irrelevant text. Avoid it with one task per chat, summarise-and-restart, pruned files and dated knowledge.

</details>

<details>
<summary>What belongs in a CLAUDE.md or AGENTS.md file?</summary>

Commands to build, test and lint, a short architecture map, coding conventions and explicit do-not rules (generated files, secrets). Keep it brief; commit it so the whole team benefits.

</details>

<details>
<summary>What should you never paste into an AI tool?</summary>

Credentials and keys, customer personal or regulated data, confidential code or documents not approved for the tool, and anything under NDA. Use placeholders and check your organisation's policy and the tool's data-retention terms.

</details>

## Related

- [[prompting-everyday-work]] for the prompt types that sit on top of context
- [[agentic-coding-workflow]] for repo instruction files in practice
- [[ai-safety-privacy-users]] for data and permission rules
- [[ai-research-workflows]] for source-grounded notebooks and search
- [[ai-engineering/tokens-context-windows]] for window limits
- [[ai-engineering/agent-memory-context]] for how agent memory is designed
- [[ai-engineering/rag]] for retrieval behind knowledge files
