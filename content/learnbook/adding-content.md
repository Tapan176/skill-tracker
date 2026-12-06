---
title: "Adding content with any AI"
summary: "Paste CONTENT_SPEC.md into any chat, ask for a topic, and commit the files it returns."
parent: null
order: 20
level: beginner
tags: [learnbook, ai]
updated: 2026-12-06
---

## TL;DR

Open `CONTENT_SPEC.md` in the repo, copy it into ChatGPT, Claude, Gemini or any model, and add your request at the bottom. Save each returned file at the path it names, and push.

## Core idea

The spec pins down three things so any model's output looks the same:

1. **Where** the file goes (`content/<roadmap>/<topic>.md`).
2. **Metadata** in YAML frontmatter (title, summary, parent, level, tags).
3. **Sections** in a fixed order, so every page reads the same way and revision questions can be extracted.

## Explained simply

It's a form the AI fills in. Because the form is always the same, the site can lay out, search and quiz you on any answer, from any model.

## Example

A good request to add after the spec:

```text
Teach me Python decorators for roadmap `python`. Parent topic: `python-functions`.
Split it into 3 topic files: basics, decorators with arguments, functools.wraps.
```

To add the files from your phone: open the repo on github.com, go to `content/python/`, choose **Add file → Create new file**, paste, and commit.

## Pitfalls

- If the model forgets the four-backtick outer fence, code blocks inside the file break its output. Ask it to "re-output with four backticks".
- Tell the model which **existing** slugs to use as `parent`, or it will invent new ones.

## Revision questions

<details>
<summary>Why is a fixed section order useful?</summary>

Every page reads the same way, the build can validate it, and the Revise page can extract questions automatically.

</details>

<details>
<summary>How do you link to another topic?</summary>

With `[[slug]]` for the same roadmap or `[[roadmap/slug]]` for another one.

</details>

<details>
<summary>What should you tell the AI besides the topic?</summary>

The roadmap slug, the parent topic slug, and how many files to split it into.

</details>

## Related

- [[how-it-works]]
- [[revising]]
