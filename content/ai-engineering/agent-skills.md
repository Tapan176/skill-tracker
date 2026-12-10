---
title: "Agent skills"
summary: "Skills package instructions, scripts and reference files into a folder with a SKILL.md that an agent loads only when relevant. Covers the open Agent Skills format, progressive disclosure, Claude Code skills and using skills through the Claude API."
parent: agents
order: 30
level: intermediate
tags: [agents, skills]
updated: 2026-12-09
sources:
  - https://agentskills.io/specification
  - https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview
  - https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices
  - https://platform.claude.com/docs/en/build-with-claude/skills-guide
  - https://code.claude.com/docs/en/skills
  - https://www.anthropic.com/engineering/equipping-agents-for-the-real-world-with-agent-skills
  - https://academy.claude.com/courses/introduction-to-agent-skills
---

## TL;DR

A **skill** is a folder containing a `SKILL.md` file (a short YAML header plus Markdown instructions) and, optionally, scripts, reference docs and templates. The agent sees only each skill's name and description at startup, reads the full instructions when a task matches, and opens extra files only if it needs them. This **progressive disclosure** lets you give an agent hundreds of specialised procedures without filling its context window. Skills follow an open format (Agent Skills) used by Claude Code, the Claude apps, the Claude API and other agent tools.

## Explained simply

### The problem, before any jargon

An AI agent (a model that can run commands, read files and take steps on its own, such as Claude Code) is good at general work, but it does not know *your* way of doing things: your release checklist, your rules for slide decks, how your team writes database migrations. The obvious fix is to paste those instructions into the prompt. That works once. Then you have twenty such procedures, and pasting all of them into every conversation wastes the model's **context window** (the limited amount of text it can hold in view at once) on instructions that have nothing to do with the task. Worse, a long pile of unrelated rules makes the model less likely to follow the one that matters.

A **skill** solves this: you write a procedure once, store it in a folder, and the agent loads it **only when the task calls for it**.

### The picture to keep in your head

Think of a new employee with a shelf of binders.

- On day one they only read the **spine labels**: "Expense claims", "Release process", "Brand guidelines". In a skill, the spine label is the **name** and **description**, stored in a short header at the top of a file called `SKILL.md`. That header is written in **YAML frontmatter**: a few `key: value` lines between two `---` lines. The agent sees every skill's name and description at the start of a session, about 100 tokens each (a **token** is roughly three quarters of a word).
- When the manager asks for a release, the employee pulls down that one binder and reads the procedure. In a skill, the procedure is the **body** of `SKILL.md`: plain Markdown steps, examples and edge cases, ideally under 5,000 tokens.
- If a page says "for hotfixes, see appendix C", they open appendix C only then. These are **reference files** in a `references/` folder next to `SKILL.md`.
- If the binder includes a ready-made calculator or form, they use it rather than building one. These are **scripts** (in `scripts/`) and **assets** such as templates (in `assets/`). When the agent runs a script, only the script's output enters its context, not the code.

This step-by-step loading is called **progressive disclosure**: level 1 is the labels, level 2 is the body, level 3 is the extra files. Because unused binders cost only their label, an agent can have hundreds of skills available.

Where the analogy breaks: a new hire might be told "you must follow this binder". A skill is guidance, not enforcement. The model can misjudge whether it applies, or skip a step. Anything that must always happen belongs in a deterministic mechanism such as a Claude Code **hook** or a permission rule.

### Step by step: "what did I change?" in Claude Code

Suppose you have 30 personal and project skills installed, one of them `explain-diff`:

```markdown
---
name: explain-diff
description: Summarises uncommitted git changes for a reviewer and flags risky edits. Use when the user asks what changed, wants a commit message, or asks for a quick review of their diff.
---

## Current changes
!`git diff HEAD --stat`

## Instructions
1. Summarise the changes above in at most three bullet points.
2. List risks: missing tests, removed error handling, hard-coded secrets or URLs.
3. Propose a one-line conventional commit message.
If there are no changes, say so and stop.
```

1. **Session start (level 1).** Claude Code reads the frontmatter of all 30 skills and gives the model their names and descriptions: roughly 30 x 100 = about 3,000 tokens. None of the bodies are loaded.
2. **You type "what did I change?".** The model compares your words with the descriptions. "Use when the user asks what changed" matches `explain-diff`.
3. **Loading the body (level 2).** Before the model sees the body, Claude Code runs the line ``!`git diff HEAD --stat` `` and replaces it with the command's real output, for example `src/app.js | 1 +`. This is **dynamic context injection**: the instructions arrive with live data.
4. **Following the instructions.** The model summarises ("Added a TODO comment at the end of src/app.js"), lists risks ("none, comment only") and proposes `chore: add TODO note in app.js`.
5. **The other 29 skills** never cost more than their label.
6. **Explicit use.** You can also type `/explain-diff` to run it on purpose. For risky skills (deploys, deleting data, sending messages) the header line `disable-model-invocation: true` means only a person can start it.

If the description had said only "Utility helpers", step 2 would never match and the skill would sit unused, however good its body.

### What goes in the folder

```text
release-notes/              # folder name matches the skill name
├── SKILL.md                # required: frontmatter + instructions
├── scripts/collect_commits.sh
├── references/style-guide.md
└── assets/template.md
```

Only two header fields are required by the open **Agent Skills** format: `name` (1 to 64 characters, lowercase letters, digits and hyphens, matching the folder) and `description` (up to 1,024 characters, saying what the skill does **and when to use it**). Steps that must be exact and repeatable (collecting commits, parsing a CSV, validating a file) belong in scripts; steps that need judgement (grouping changes, choosing a tone) belong in the instructions.

### Where skills live and how they relate to other tools

- **Claude Code**: personal skills in `~/.claude/skills/<name>/`, team skills committed in `.claude/skills/<name>/`, or shipped in a plugin. Old custom slash commands have been merged into skills.
- **Claude apps**: built-in document skills (Word, Excel, PowerPoint, PDF), plus custom ones uploaded as a zip.
- **Claude API**: upload through the `/v1/skills` endpoints and attach skills to the code execution tool's container.
- Skills do not sync automatically between these places (as of December 2026); put each where it is needed.

Compared with the alternatives: `CLAUDE.md` or a system prompt is **always** loaded, so keep it to short facts every session needs. An **MCP server** gives live access to an outside system; a skill teaches how your team uses it. A **subagent** gives a side task its own separate context. A hook runs deterministically on events.

### How you will use this

- When you catch yourself pasting the same instructions into chat a third time, turn them into a skill.
- When a section of `CLAUDE.md` grows into a multi-step procedure, move it into a skill so it loads only when relevant.
- Write the description like a search query: what it does plus the words users actually say when they need it.
- Keep `SKILL.md` short; push detail into `references/` and repeatable logic into `scripts/`.
- Read every file of a third-party skill before installing it, as you would review any dependency: a skill can tell the agent to run code or fetch content.

## Core idea

### The problem skills solve

General-purpose agents are smart but do not know *your* way of doing things: your release checklist, your brand rules for slides, how your team writes SQL migrations. You could paste those instructions into every prompt or into a giant system prompt, but that wastes context on every turn, even when the task has nothing to do with releases or slides.

A skill is **packaged know-how that loads on demand**. You write the procedure once, the agent pulls it in only when it is relevant.

### Anatomy of a skill

```text
release-notes/              # folder name = skill name
├── SKILL.md                # required: frontmatter + instructions
├── scripts/                # optional: code the agent can run
│   └── collect_commits.sh
├── references/             # optional: docs the agent reads when needed
│   └── style-guide.md
└── assets/                 # optional: templates, data files, images
    └── template.md
```

`SKILL.md` starts with **YAML frontmatter** (key-value metadata between `---` lines):

| Field | Required | Rules (Agent Skills spec) |
| --- | --- | --- |
| `name` | Yes | 1 to 64 chars; lowercase letters, digits, hyphens; no leading, trailing or double hyphens; should match the folder name |
| `description` | Yes | 1 to 1024 chars; says *what* the skill does and *when* to use it |
| `license`, `compatibility`, `metadata` | No | Licence, environment needs (max 500 chars), free-form key-value data |
| `allowed-tools` | No | Experimental list of pre-approved tools |

The body below the frontmatter is plain Markdown instructions: steps, examples, edge cases. The Claude API adds a couple of extra rules: names cannot contain "anthropic" or "claude", and neither field may contain XML tags.

### Progressive disclosure: three levels

```mermaid
flowchart TD
  A["Session starts"] --> B["Level 1: name + description of every skill, about 100 tokens each"]
  B --> C{"Does the task match a description?"}
  C -->|No| D["Skill costs nothing more"]
  C -->|Yes| E["Level 2: read SKILL.md body, ideally under 5k tokens"]
  E --> F{"Need more detail or code?"}
  F -->|Read| G["Level 3: open references/*.md"]
  F -->|Run| H["Level 3: run scripts/*, only the output enters context"]
```

This is why the **description is the most important line you write**: it is the only part the agent sees when deciding whether to load the skill. "Helps with PDFs" is useless; "Extract text and tables from PDFs, fill PDF forms, merge PDFs. Use when the user mentions PDFs or forms" works.

Running a script is especially efficient: the agent does not have to read or generate the code, it just executes it and reads the result. Deterministic steps (parsing, validation, formatting) belong in scripts; judgement belongs in instructions.

### Where skills run

| Surface | Built-in skills | Custom skills | How you add them |
| --- | --- | --- | --- |
| Claude Code | Bundled skills such as `/code-review`, `/doctor`, `/claude-api` | Yes | `~/.claude/skills/<name>/` (personal), `.claude/skills/<name>/` (project, commit it), or a plugin |
| Claude apps (claude.ai, Cowork) | Document skills: `docx`, `xlsx`, `pptx`, `pdf` | Yes (paid plans, code execution on) | Upload a zip in settings |
| Claude API | Same document skills | Yes | Upload via the `/v1/skills` endpoints; attach in the `container` parameter with the code execution tool |
| Other agents | Varies | Yes | Agent Skills is an open format; many tools read the same folder layout |

Custom skills do **not** sync automatically between the API, claude.ai and local Claude Code folders (claude.ai account skills can be synced into Claude Code sessions where you sign in with that account).

### Skills compared with other ways to extend an agent

| Mechanism | Loaded | Best for | Enforced? |
| --- | --- | --- | --- |
| `CLAUDE.md` / system prompt | Always | Short facts every session needs (build command, conventions) | No, guidance |
| **Skill** | On demand | Multi-step procedures, domain know-how, bundled scripts | No, guidance |
| MCP server ([[mcp]]) | Tool list at start | Live access to external systems and data | Protocol-level |
| Subagent ([[subagents]]) | When delegated | Isolated context for a side task | No |
| Hook (Claude Code) | On events | Rules that must always run (format, block) | Yes, deterministic |

A useful rule: if you keep pasting the same instructions into chat, or a section of `CLAUDE.md` has grown into a procedure, make it a skill. Skills and MCP combine well: an MCP server gives access to a system, a skill teaches the agent *how* your team uses it.

### Extra features in Claude Code

Claude Code follows the open format and adds frontmatter of its own (version 2.1.x, late 2026):

- `disable-model-invocation: true`: only you can run it by typing `/name` (good for deploys).
- `user-invocable: false`: hidden from the `/` menu; Claude uses it as background knowledge.
- `allowed-tools`: tools pre-approved while the skill is active.
- `context: fork`: run the skill in a separate subagent context.
- `paths`: glob patterns that activate the skill for matching files.
- **Arguments**: `$ARGUMENTS` (everything typed after `/name`), `$0`, `$1`...
- **Dynamic context injection**: a line like `` !`git diff HEAD` `` runs the command and inlines its output before Claude reads the skill.

Custom slash commands (`.claude/commands/*.md`) have been merged into skills: old command files still work, but new work should use skill folders.

## Example

### 1. A first Claude Code skill

```bash
mkdir -p ~/.claude/skills/explain-diff
```

```markdown
---
name: explain-diff
description: Summarises uncommitted git changes for a reviewer and flags risky edits. Use when the user asks what changed, wants a commit message, or asks for a quick review of their diff.
---

## Current changes
!`git diff HEAD --stat`

## Instructions
1. Summarise the changes above in at most three bullet points.
2. List risks: missing tests, removed error handling, hard-coded secrets or URLs.
3. Propose a one-line conventional commit message.
If there are no changes, say so and stop.
```

Save it as `~/.claude/skills/explain-diff/SKILL.md`. The `` !`...` `` line is replaced by the command's output before Claude reads the skill, so the instructions arrive with real data.

```bash
cd your-repo && echo "// TODO" >> src/app.js
claude
> what did I change?          # matches the description, so Claude loads the skill
> /explain-diff               # or run it explicitly
```

Expected result (wording varies):

```text
- Added a TODO comment at the end of src/app.js.
Risks: none, comment only.
Commit: chore: add TODO note in app.js
```

### 2. A team skill with a script and a reference file

```text
.claude/skills/release-notes/
├── SKILL.md
├── scripts/collect_commits.sh
└── references/style-guide.md
```

```markdown
---
name: release-notes
description: Drafts customer-facing release notes from git history since the last tag. Use when the user asks for release notes, a changelog entry or a "what shipped" summary.
disable-model-invocation: true
allowed-tools: Bash(bash .claude/skills/release-notes/scripts/collect_commits.sh*)
---

1. Run `bash .claude/skills/release-notes/scripts/collect_commits.sh` to list commits since the last tag.
2. Group them into Features, Fixes and Internal. Drop Internal from the final notes.
3. Follow the tone rules in [the style guide](references/style-guide.md) before writing.
4. Output Markdown with a `## vX.Y.Z` heading. Use $ARGUMENTS as the version if given.
```

```bash
#!/usr/bin/env bash
# scripts/collect_commits.sh: deterministic step, so it is a script, not prose
set -euo pipefail
last_tag=$(git describe --tags --abbrev=0 2>/dev/null || git rev-list --max-parents=0 HEAD)
git log "${last_tag}..HEAD" --pretty=format:'%s'   # subjects only keeps context small
```

```markdown
<!-- references/style-guide.md -->
- Write for customers, not engineers: say what they can now do.
- One sentence per item, present tense, no ticket numbers.
```

Commit the folder, then any teammate runs:

```bash
claude
> /release-notes 2.4.0
```

Expected result: Claude runs the script without a permission prompt (pre-approved by `allowed-tools`), reads the style guide only at step 3, and returns something like:

```text
## v2.4.0
### Features
- You can now export reports as CSV.
### Fixes
- Login no longer fails when your password contains a plus sign.
```

`disable-model-invocation: true` means Claude never starts a release write-up on its own; a person decides.

### 3. Using a built-in skill through the Claude API

Skills run inside the code execution tool's container. This uses Anthropic's prebuilt `xlsx` skill with the Python SDK (`pip install anthropic`); the Skills API no longer needs a beta header.

```python
import anthropic

client = anthropic.Anthropic()  # reads ANTHROPIC_API_KEY

response = client.messages.create(
    model="claude-opus-5-5",
    max_tokens=4096,
    container={  # which skills the sandbox should load
        "skills": [{"type": "anthropic", "skill_id": "xlsx", "version": "latest"}]
    },
    tools=[{"type": "code_execution_20250825", "name": "code_execution"}],  # skills need this tool
    messages=[{"role": "user", "content": "Create a monthly budget spreadsheet with rent, food and transport rows and a total."}],
)

print(response.stop_reason)

# Files the skill created come back as file IDs inside code-execution result blocks
for block in response.content:
    if block.type == "bash_code_execution_tool_result" and block.content.type == "bash_code_execution_result":
        for out in block.content.content:
            meta = client.files.retrieve_metadata(file_id=out.file_id)
            client.files.download(file_id=out.file_id).write_to_file(meta.filename)
            print("Downloaded:", meta.filename)
```

Expected output (the file name is chosen by the model and varies):

```text
end_turn
Downloaded: monthly_budget.xlsx
```

Custom skills work the same way after you upload them through the `/v1/skills` endpoints: use `"type": "custom"` and the returned `skill_id` (it starts with `skill_`) in the `container` list.

## Pitfalls

- **Vague descriptions.** If the description does not say *when* to use the skill, the agent will not load it (or will load it at the wrong time). Include trigger phrases users actually say.
- **Giant SKILL.md files.** Everything in the body loads at once. Keep it under about 500 lines and push details into `references/` files one level deep.
- **Prose where a script belongs.** Asking the model to "carefully parse the CSV" is slower and less reliable than shipping `scripts/parse.py` and telling it to run it.
- **Installing skills you have not audited.** A skill can tell the agent to run code or fetch URLs. Read every file, especially scripts and anything that pulls external content, before installing. Treat skills like software dependencies.
- **Letting the agent auto-run risky workflows.** For deploys, data deletion or sending messages, set `disable-model-invocation: true` (Claude Code) so only a human can trigger them.
- **Name mismatches and reserved words.** The `name` must be lowercase with hyphens and should match the folder; on the API it cannot contain "anthropic" or "claude". Validate with the `skills-ref validate` tool from the spec.
- **Expecting skills to sync everywhere.** A skill in `~/.claude/skills` is not in your API workspace or claude.ai account; upload or commit it where it is needed.
- **Using a skill for a hard rule.** Skills are guidance the model can decide not to follow. If something must always happen, use a hook or a permission rule.

> **Note:** The description is the skill's trigger. Write it like a search query the agent will match against: what it does, plus the situations and words that should activate it.

## Revision questions

<details>
<summary>What are the three levels of progressive disclosure and what loads at each?</summary>

Level 1 is the name and description of every skill, loaded at startup. Level 2 is the `SKILL.md` body, loaded when a task matches. Level 3 is extra files (references, scripts, assets), read or executed only when the instructions call for them.

</details>

<details>
<summary>Why is it better to put deterministic logic in a script inside the skill?</summary>

Scripts run reliably and only their output enters the context, so the model does not spend tokens reading or regenerating code and does not make parsing mistakes. Instructions are better for steps needing judgement.

</details>

<details>
<summary>When would you choose a skill over a CLAUDE.md entry, and over an MCP server?</summary>

Use a skill instead of CLAUDE.md for multi-step procedures that only matter for some tasks, since a skill loads on demand. Use MCP when the agent needs live access to an external system; a skill teaches how to use that access.

</details>

<details>
<summary>What would happen if a skill's description said only "Utility helpers"?</summary>

The agent would rarely, if ever, match it to a task, so the skill would sit unused (or be loaded at random). The instructions would be fine but never reached.

</details>

<details>
<summary>What security checks should you do before installing a third-party skill?</summary>

Read SKILL.md and every bundled file, look for unexpected network calls, file access outside the task, or instructions that fetch and follow external content. Only install from trusted sources and treat it like installing software.

</details>

<details>
<summary>Practical: write the frontmatter for a skill that formats SQL migrations, which only a person should trigger.</summary>

```yaml
---
name: sql-migration-format
description: Formats and checks new SQL migration files against team conventions (naming, transactions, down migrations). Use when creating or reviewing a database migration.
disable-model-invocation: true
---
```

</details>

## Related

- [[agents]]
- [[subagents]]
- [[mcp]]
- [[claude-code-workflows]]
- [[system-prompts]]
- [[agent-safety]]
