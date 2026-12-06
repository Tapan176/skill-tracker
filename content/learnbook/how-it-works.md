---
title: "How learnbook works"
summary: "Every topic is a Markdown file in the repo. Pushing a file rebuilds the site with navigation, search and revision cards."
parent: null
order: 10
level: beginner
tags: [learnbook, meta]
updated: 2026-12-06
---

## TL;DR

Each topic is one Markdown file under `content/<roadmap>/`. When you push to GitHub, Vercel rebuilds the site: the tree, roadmap page, full-text search and flashcards all come from those files.

## Core idea

- **Roadmap**: a folder in `content/` with a `roadmap.md` describing it.
- **Topic**: any other `.md` file in that folder. Its `parent` field places it in the tree.
- **Validation**: `npm run validate` (also run on every build) checks frontmatter, the seven required sections, parents and links. A broken file fails the build, so the live site never shows half-broken content.

| You do | The site does |
| --- | --- |
| Add `content/docker/volumes.md` | New page at `/docker/volumes/` |
| Set `parent: docker-basics` | Nests it under that topic |
| Add `<details>` questions | They appear in Revise |

```mermaid
flowchart LR
  A["AI chat + CONTENT_SPEC.md"] --> B["content/roadmap/topic.md"]
  B -->|git push| C[GitHub]
  C --> D["Vercel build: validate + export + search index"]
  D --> E[Your site and phone app]
```

## Explained simply

Think of the repo as a notebook and the site as a printed, indexed copy of it that reprints itself every time you add a page.

## Example

```bash
# Add a topic locally and check it before pushing
npm run validate
git add content/docker/volumes.md
git commit -m "Add Docker volumes"
git push   # Vercel deploys in about a minute
```

## Pitfalls

- Filenames are the URL slug, so use kebab-case: `docker-volumes.md`, not `Docker Volumes.md`.
- A `parent` must be a topic slug in the **same** roadmap folder.

> **Note:** Your progress marks (learned, revisit) live in your browser's local storage, so they don't sync between devices.

## Revision questions

<details>
<summary>Where does a topic's URL come from?</summary>

From its folder and file name: `content/docker/volumes.md` becomes `/docker/volumes/`.

</details>

<details>
<summary>What happens if an AI produces a file with a missing section?</summary>

The validator fails the build with the file name and the missing heading, and the previous deployment stays live.

</details>

<details>
<summary>How do you nest a topic under another one?</summary>

Set `parent:` in its frontmatter to the other topic's slug.

</details>

## Related

- [[adding-content]]
- [[revising]]
