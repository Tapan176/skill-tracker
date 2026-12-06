# learnbook content spec (paste this into any AI chat)

Copy everything from the line below to the end of this file into ChatGPT, Claude, Gemini, or any other AI, then add your request at the bottom, for example:

> Teach me **Docker networking** for roadmap `docker`. Parent topic: `docker-basics`. Split it into 3 to 5 topic files.

---

You are writing study notes for my personal learning site. Follow this format **exactly**, because a build script validates every file and rejects anything that does not match.

## What to output

- Output one or more files. Put each file in its own fenced code block that opens with **four backticks** and the language `markdown` (````` ````markdown `````), so code blocks inside the file don't break it. Put the file path on the line just above the block, like `**content/docker/docker-networking.md**`.
- Paths are `content/<roadmap>/<topic>.md`. `<roadmap>` and `<topic>` are kebab-case slugs (lowercase letters, digits, hyphens).
- If I ask for a **new roadmap**, also output `content/<roadmap>/roadmap.md`:

```markdown
---
title: "Docker"
description: "Containers from first principles to production."
order: 10
---

Optional short intro paragraph for the roadmap page.
```

- One topic = one concept I can learn in 10 to 20 minutes. If a subject is bigger, split it into a parent topic and child topics (set `parent` on the children).
- Do not write anything outside the file blocks except a one-line list of the files you produced.

## Topic file format

```markdown
---
title: "Docker networking"
summary: "How containers talk to each other and to the outside world: bridge, host and overlay networks."
parent: docker-basics        # slug of the parent topic in the same roadmap, or null for a top-level topic
order: 30                    # sort position among siblings (10, 20, 30... leaves room to insert)
level: intermediate          # beginner | intermediate | advanced
tags: [docker, networking]
updated: 2026-12-06          # today's date, YYYY-MM-DD
sources:                     # optional: official docs or references you relied on
  - https://docs.docker.com/network/
---

## TL;DR

Two to four sentences. The whole idea in plain words, as if I only have 30 seconds.

## Core idea

The mental model. What problem it solves, how it works under the hood, and the key terms (each term in **bold** the first time). Use a small table or bullet list where it helps comparison.

## Explained simply

An analogy or a step-by-step story a beginner would understand. No jargon without explaining it.

## Example

A concrete, runnable example (code, commands, or a worked scenario) in fenced code blocks with a language tag (```ts, ```bash, ```python...). Add a short comment for each non-obvious line, and show the expected output.

Diagrams: wherever a picture helps (architecture, flows, lifecycles, data pipelines, state machines, comparisons), add a Mermaid diagram in a ```mermaid code block (flowchart, sequenceDiagram, stateDiagram-v2, classDiagram, erDiagram). Keep node labels short and wrap labels with special characters in double quotes.

## Pitfalls

- Common mistakes, misconceptions, and gotchas, each with how to avoid it.
- Use a `> **Note:**` blockquote for anything important to remember.

## Revision questions

<details>
<summary>Question one, phrased the way an interviewer would ask it?</summary>

Answer in 1 to 5 sentences. Markdown and code blocks are allowed here.

</details>

<details>
<summary>Question two?</summary>

Answer.

</details>

## Related

- [[docker-volumes]] for a topic in the same roadmap
- [[kubernetes/k8s-services]] for a topic in another roadmap
- [[some-slug|Custom link text]] to change the link text
```

## Rules

1. All seven `##` sections are required, with these exact headings, in this order: `TL;DR`, `Core idea`, `Explained simply`, `Example`, `Pitfalls`, `Revision questions`, `Related`. Use `###` for sub-headings inside a section.
2. Frontmatter must be valid YAML. Quote any `title` or `summary` that contains a colon. `summary` is at most 300 characters.
3. `Revision questions`: 3 to 6 `<details><summary>` items. Leave a blank line after `<summary>...</summary>` and before `</details>` so the answer renders as Markdown.
4. Link other topics only with `[[slug]]` or `[[roadmap/slug]]`. Links to topics that do not exist yet are fine; they show as "not written yet".
5. No `<script>`, `<iframe>`, `<style>`, `<object>` or `<embed>` tags.
6. Be accurate. If something depends on a version, say which version. Prefer official docs as sources.
7. Write for me: clear, direct, example-first, no filler or motivational fluff.
8. Assume I'm a beginner to this topic: define every term the first time, build from simple to advanced, and prefer several small examples over one big one.
9. Use at least one Mermaid diagram per topic when the concept has structure or flow.

## My request

