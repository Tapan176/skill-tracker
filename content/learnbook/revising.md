---
title: "Searching and revising"
summary: "Find anything with full-text search, mark topics as learned or revisit, and drill questions in Revise."
parent: how-it-works
order: 10
level: beginner
tags: [learnbook, revision]
updated: 2026-12-06
---

## TL;DR

Search covers every word of every topic. Mark topics **Learning**, **Learned** or **Revisit**, then use Revise with "Only topics marked Revisit" to drill weak spots.

## Core idea

- **Search** is built at deploy time with Pagefind and runs in your browser, so it is instant and works on a free static host.
- **Status marks** are saved per browser and show as coloured dots in the tree and roadmap.
- **Revise** turns every `<details>` question into a flashcard.

## Explained simply

Search is the index at the back of the book. Status marks are sticky notes. Revise is the stack of cue cards.

## Example

```text
1. Read a topic and press "Revisit" if it didn't stick.
2. Later, open Revise, tick "Only topics marked Revisit", press Shuffle.
3. Once you can answer them, open the topic and press "Learned".
```

## Pitfalls

- Search results only update after a deploy, not while running `npm run dev`.
- Clearing browser data clears your progress marks.

## Revision questions

<details>
<summary>Where does search run?</summary>

In your browser, using an index generated during the build.

</details>

<details>
<summary>Where do Revise questions come from?</summary>

The `<details><summary>` items in each topic's "Revision questions" section.

</details>

<details>
<summary>How do you focus revision on weak topics?</summary>

Mark them "Revisit" and enable "Only topics marked Revisit" on the Revise page.

</details>

## Related

- [[adding-content]]
