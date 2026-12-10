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

## Explained simply

The beginner's walkthrough, written before any reference material and readable on its own (about 700 to 1,200 words). Use `###` sub-headings like these:

### The problem, before any jargon

What goes wrong without this idea, in everyday words. Why someone invented it.

### The picture to keep in your head

One analogy, carried through, where each part of the analogy maps onto a real term (introduce each term in **bold** here). Say where the analogy breaks if it matters.

### Step by step: <a tiny worked case>

Walk through one small concrete case by hand, one numbered step at a time, showing the intermediate values (a trace table works well). The reader should be able to reproduce it with pen and paper.

### <More sub-sections as needed>

Explain each moving part in plain sentences, then finish with how to recognise or use this in practice.

## Core idea

The reference material: how it works under the hood, every type or variant with a comparison table, formulas, versions and numbers. A reader who finished "Explained simply" should be able to follow it. Give each table row a sentence of explanation where it is not obvious.

## Example

A concrete, runnable example (code, commands, or a worked scenario) in fenced code blocks with a language tag (```ts, ```bash, ```python...). Add a short comment for each non-obvious line, and show the expected output.

Diagrams: wherever a picture helps (architecture, flows, lifecycles, data pipelines, state machines, comparisons), add a Mermaid diagram in a ```mermaid code block (flowchart, sequenceDiagram, stateDiagram-v2, classDiagram, erDiagram). Keep node labels short and wrap labels with special characters in double quotes.

Charts: for anything you would see on a price chart (candles, patterns, indicators, levels, option payoffs), add a ```chart code block as described under "Charts" below.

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

## Charts

A ```chart code block holds a small YAML spec. The site turns it into a theme-aware SVG chart at build time, so describe the picture with data instead of words. Example:

````markdown
```chart
title: "Hammer at support"
caption: "Illustration. Price bounces from support with a long lower wick."
path: [[0,110], [12,100], [20,106], [26,101], [40,114]]
bars: 41
noise: 0.03
indicators: [sma 20, volume]
levels: [{ price: 100, label: Support, kind: support, from: 10 }]
lines: [{ from: [12,100], to: [26,101], extend: true, kind: support }]
marks: [{ at: 26, text: Hammer, pos: below, kind: bull }]
```
````

- `path` lists `[bar, price]` waypoints and the site draws synthetic candles that follow them. `bars` is the number of candles (default 60); `noise` is the wiggle as a fraction of the price range (default 0.04, 0 for smooth). Repeat a bar index (`[12,100], [12,106]`) to draw a price gap. `volumeBoost: { "30": 3 }` makes bar 30's volume 3 times normal.
- Use `candles: [[open, high, low, close], ...]` instead of `path` when exact candles matter, for example candlestick patterns. Include 3 to 6 candles of context before the pattern.
- `indicators`: overlays `sma N`, `ema N`, `bb N K`, `vwap`; panes under the chart `volume`, `rsi N`, `macd FAST SLOW SIGNAL`, `atr N`, `stoch K D`, `obv`.
- Drawings: `levels` (horizontal line: `price`, `label`, `kind`, `from`/`to` bar), `zones` (price band: `from`, `to`, `label`, `kind`, `start`/`end` bar), `lines` (trendline: `from`/`to` as `[bar, price]`, `extend`, `dashed`), `marks` (arrow and text: `at` bar, `text`, `pos: above|below`, or `price` for a dot), `highlight: [3, 4]` (shade bars 3 to 4), `fib: { from: [bar, price], to: [bar, price] }` (retracement levels), `profile: true` (volume profile with POC and value area), `trade: { side: long, entry, stop, target, from: bar }` (risk and reward boxes).
- `kind` sets the colour: `support`, `bull`, `target` are green; `resistance`, `bear`, `stop` are red; `entry` is blue; `neutral` is grey.
- `type: line` with `series: [{ name: Equity, path: [...] }]` (or `values: [...]`) draws a line chart; add `drawdown: true, fill: true` to a series for an underwater (drawdown) curve.
- `type: payoff` with `range: [80, 120]` and `legs: [{ type: call, side: long, strike: 100, premium: 5, qty: 1 }]` draws an option payoff at expiry with break-evens. Leg types: `call`, `put`, `stock` (with `price`).
- `panels: [ {...}, {...} ]`, with an optional `title`, `caption` and `columns`, puts several small charts in a grid. Give each panel its own short `title` and `caption`.
- Prices in charts are illustrations; say so in the caption when they are made up. An invalid spec fails the build with the chart number and the field that is wrong.

## Rules

1. All seven `##` sections are required, with these exact headings, in this order: `TL;DR`, `Explained simply`, `Core idea`, `Example`, `Pitfalls`, `Revision questions`, `Related`. Use `###` for sub-headings inside a section.
2. Frontmatter must be valid YAML. Quote any `title` or `summary` that contains a colon. `summary` is at most 300 characters.
3. `Revision questions`: 3 to 6 `<details><summary>` items. Leave a blank line after `<summary>...</summary>` and before `</details>` so the answer renders as Markdown.
4. Link other topics only with `[[slug]]` or `[[roadmap/slug]]`. Links to topics that do not exist yet are fine; they show as "not written yet".
5. No `<script>`, `<iframe>`, `<style>`, `<object>` or `<embed>` tags.
6. Be accurate. If something depends on a version, say which version. Prefer official docs as sources.
7. Write for me: clear, direct, example-first, no filler or motivational fluff.
8. Assume I'm a beginner to this topic: define every term the first time, build from simple to advanced, and prefer several small examples over one big one. Never use a term before explaining it, and never let a table or formula stand alone without a sentence saying what it means.
9. Use at least one Mermaid diagram per topic when the concept has structure or flow, and a `chart` block when the concept is something you would see on a price chart.

## My request

