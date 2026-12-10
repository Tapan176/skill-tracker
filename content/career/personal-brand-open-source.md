---
title: "Portfolio, open source and personal brand"
summary: "How to make your skills visible: portfolio projects that signal real ability, contributing to open source, writing, a useful GitHub and LinkedIn presence, and networking that does not feel fake."
parent: null
order: 50
level: beginner
tags: [career, portfolio, open-source]
updated: 2026-12-09
sources:
  - https://opensource.guide/how-to-contribute/
  - https://docs.github.com/en/account-and-profile/setting-up-and-managing-your-github-profile
  - https://goodfirstissue.dev/
  - https://www.swyx.io/learn-in-public
---

## TL;DR

Hiring is a trust problem: employers cannot see inside your head, so they look for **evidence**. A few well-finished projects, visible contributions to real open-source software, and clear writing are evidence that survives the AI era, because they show judgement, follow-through and communication, not just that you can type code. Aim for quality and a coherent story over quantity and daily streaks.

## Explained simply

### The problem, before any jargon

Hiring is a trust problem. An employer cannot see inside your head, and a resume is just claims. So they look for **evidence**: something they can open and check. For years, a simple app on your GitHub counted as evidence. Today anyone can generate a plausible to-do app in minutes, so a to-do app proves almost nothing.

What is still hard to fake: software that real people actually use, contributions that strangers reviewed and accepted, and writing that shows you understand trade-offs. Recruiters also skim a profile in well under a minute, so you need a clear, fast signal and easy proof behind it. A **personal brand** here is not self-promotion. It is simply a small, coherent, visible body of evidence that says "this person finishes things and communicates well".

### The picture to keep in your head

You are a chef without a restaurant. Nobody can taste your cooking from a CV. So:

- **A food stall** is a deployed project with real users. People can taste it.
- **Helping in a famous kitchen** is contributing to open source. Respected cooks reviewed your work and let it onto the menu.
- **Writing down your recipes, including what failed** is a blog. It shows how you think.
- **Chatting with other cooks at the market** is networking. It is how people learn your name.

Over time people vouch for you, and the restaurant owner already knows your name before the interview. The analogy breaks in one place: food is tasted once, while code and writing stay public, so quality matters more than volume. Three finished projects beat twenty abandoned ones.

### Step by step: your first open-source contribution

**Open source software (OSS)** is software whose source code is public under a licence that lets others use and modify it. Contributing proves you can read unfamiliar code, talk to strangers and handle review. Here is a small, realistic path.

1. **Pick a project you already use.** You know its pain points. Say it is a command-line tool you run weekly, and its docs have a wrong example.
2. **Read the rules.** Open `README`, `CONTRIBUTING` and the code of conduct. Scan the last few merged pull requests to see the tone and speed of review.
3. **Find or file an issue.** Search the issue list for the problem. If none exists, open one with a clear title, the page, what is wrong, and what you propose. For bugs, include a minimal reproduction (the smallest steps that show the problem).
4. **Say you will take it.** Comment "I would like to fix this, is that okay?" Large changes should always be discussed first.
5. **Make a small, focused change.** One pull request, one concern. Fix the example, run the project's tests, and write a short description: what was wrong, what changed, how you checked.
6. **Respond to review quickly and politely.** If the maintainer asks for a rename or a reworded sentence, do it, even on minor points where you disagree. You are a guest in their project.
7. **Celebrate, then repeat.** One merged pull request is a real artefact: a link, with a stranger's approval, that you can show. Next time, try a bug fix or a missing test.

Contribution is not only code. Documentation fixes, bug reports, triaging other people's issues, tests and tooling all count. Many maintainers now receive floods of low-effort AI-generated pull requests. Do not submit generated changes you do not understand, disclose significant AI help if the project asks, and follow each project's AI policy.

### What makes a portfolio project convincing

A strong project has four properties:

1. **A real user or problem,** even if the user is you or a friend. "I built this to track my gym sets and used it for six months" beats a cloned tutorial.
2. **Evidence of engineering, not only features:** tests, CI, a deployed URL, a README with the architecture, a short decision log (why Postgres, why a queue) and known limitations.
3. **Depth in one area** that matches the role you want. Backend: auth, migrations, rate limiting and a load test result. Data: a pipeline with quality checks. AI: an app with a real evaluation set and cost numbers.
4. **Honest AI disclosure.** Using AI to code is normal. But you must be able to explain every line and design choice, because that is exactly what an interviewer will test. See [[ai-productivity/reviewing-ai-code]].

Pin your best three repositories. Give each a README with what it is, a screenshot or demo link, how to run it and the architecture in a paragraph. Do not game the contribution graph, archive dead experiments, and rotate any secret you ever committed by mistake.

### Writing, profile and networking

- **Writing** compounds. Good topics: a bug that took two days, a comparison with real numbers, a design decision and its trade-offs. A simple format is: problem, what I tried, what worked, what I would do differently. One post a month beats a burst then silence.
- **LinkedIn and your headline:** state the value ("Backend engineer building reliable payment APIs"), not "seeking opportunities". Write experience bullets as outcomes ("cut p95 latency, the response time 95% of requests beat, from 800 ms to 200 ms"), not duties. See [[software-engineering/resume-and-job-search]].
- **Networking** is building mutual relationships, not collecting contacts. Give first: answer a question, review a pull request, share a resource. Be specific when you ask: "I read your post on X, how did you decide Y?" beats "can I pick your brain?". Acquaintances (weak ties) often bring more new opportunities than close friends, because they connect you to different circles. Many roles are filled partly through referrals, because a referral is a trust shortcut.

### How you will use this

- Choose one target role, then pick one project that signals it, with evidence (tests, a live URL, numbers).
- Make one small open-source contribution this month, starting with docs or a bug report.
- Write down one thing you learned each month, in problem, tried, worked, changed form.
- Keep your GitHub profile clean: a short README, three pinned repos, no leaked secrets.
- Keep a list of people you have helped or talked to, and check in every few months with something useful.

## Core idea

### Why visibility matters more now

When anyone can generate a plausible to-do app in minutes, a to-do app proves nothing. Signal comes from things that are hard to fake: shipped software that real people use, reviewed contributions accepted by strangers, and explanations that show you understand trade-offs. Recruiters and hiring managers still skim in under a minute per profile, so you need a clear, fast signal and easy proof.

```mermaid
flowchart LR
  A["Build and ship"] --> B["Write about it"]
  B --> C["Share where peers gather"]
  C --> D["Conversations and referrals"]
  D --> E["Interviews with warm intros"]
  A --> F["Contribute upstream"]
  F --> D
```

### Portfolio projects that signal skill

A strong project has these properties:

1. **A real user or real problem**, even if the user is you or a friend. "I built this to track my gym sets and used it for 6 months" beats a cloned tutorial.
2. **Evidence of engineering, not only features**: tests, CI, a deployed URL, monitoring or logs, a README with architecture, a decision log (why Postgres, why queue), and known limitations.
3. **Depth in one area** aligned with the role you want. Backend: a service with auth, migrations, rate limiting, load test results. Data: a pipeline with data-quality checks. AI: an app with a real evaluation set and cost numbers.
4. **Honest AI disclosure.** Using AI to code is normal. Be ready to explain every line and design choice in an interview; that is what the interviewer will test. See [[ai-productivity/reviewing-ai-code]].

Project ideas by target role:

| Target role | Project that signals | Evidence to include |
| --- | --- | --- |
| Backend | Multi-tenant API with auth and background jobs | OpenAPI doc, load test, schema diagram |
| Platform/SRE | Deploy pipeline plus observability for a sample app | Terraform repo, SLO doc, incident write-up |
| AI engineer | RAG or agent app for a niche domain | Eval set, accuracy and cost table, failure analysis |
| Data engineer | Ingestion-to-dashboard pipeline | Tests, freshness checks, data contract |
| Security | Threat model and fixes for a deliberately vulnerable app | Write-up, before/after findings |
| Frontend | Accessible, performant app with real data | Lighthouse results, a11y audit |

Three to five finished items beats twenty abandoned repos. Pin the best three.

### Contributing to open source

**Open source software (OSS)** is software whose source is public under a licence that lets others use and modify it. Contributing proves you can read unfamiliar code, communicate with strangers and handle review.

Types of contribution (not only code):

- **Documentation** fixes and examples; usually welcomed and low risk.
- **Bug reports** with a minimal reproduction.
- **Triage**: reproduce others' bugs, label, close duplicates.
- **Tests and tooling**: add missing tests, improve CI.
- **Bug fixes and small features**, starting from issues labelled "good first issue" or "help wanted".
- **Maintaining**: reviewing PRs, releases, answering questions.

How to start (following the Open Source Guides):

1. Pick a project you already use, so you know the pain points.
2. Read `README`, `CONTRIBUTING`, and the code of conduct. Check recent merged PRs for tone and pace.
3. Comment on an issue to claim it, or ask before large changes.
4. Make a small, focused pull request with tests and a clear description.
5. Respond to review quickly and politely; accept requests even when you disagree on minor points.

Etiquette in the AI era: many maintainers now see floods of low-effort AI-generated PRs. Do not submit generated changes you do not understand, disclose significant AI assistance if the project asks, and follow each project's AI policy.

### Writing and public learning

Writing is a compounding asset. Good topics: a bug you spent two days on, a comparison you ran with numbers, a design decision and its trade-offs, notes from reading a paper or a codebase. Format: problem, what I tried, what worked, what I would do differently. Publish on your own site or a platform you can export from. Consistency (one post a month) beats bursts. Talks at meetups are the same skill in a room.

### GitHub profile

- A **profile README** stating who you are, what you build, and links to your best three projects.
- Pinned repositories with clear READMEs: what it is, screenshot or demo link, how to run, architecture in a paragraph.
- A real commit history in public repos matters less than the quality of what is pinned. Do not game the contribution graph.
- Clean up: archive dead experiments, remove committed secrets (rotate any leaked key immediately).

### LinkedIn and professional presence

- Headline stating the value, not just the title: "Backend engineer building reliable payment APIs" beats "Seeking opportunities".
- An About section with 3-4 sentences, concrete achievements with numbers, and a link to your portfolio.
- Experience bullets with outcomes ("cut p95 latency from 800 ms to 200 ms") rather than duties. See [[software-engineering/resume-and-job-search]].
- Turn on recruiter signals (open to work visible to recruiters only) if you are searching.
- Post occasionally about real work; comment helpfully on others' posts.

### Networking without being fake

**Networking** is building mutual relationships, not collecting contacts. Most good roles are filled through referrals at least in part, because a referral is a trust shortcut.

- Give first: answer questions, share a useful resource, review a PR.
- Be specific when you ask: "I read your post on X; how did you decide Y?" beats "can I pick your brain?"
- Maintain **weak ties**: acquaintances often bring more new opportunities than close friends because they connect you to different networks.
- Join where your target peers gather: a project's Discord, local meetups, conferences, internal communities.
- Keep a simple list of people and last contact date, and check in every few months with something useful.

## Example

### Example 1: a project README skeleton

```markdown
# fleetwatch
Tracks delivery-van GPS pings and alerts on route deviations.

Demo: https://example.com/fleetwatch  |  Architecture: docs/architecture.md

## Why
Existing tools were too costly for a 10-van business I volunteer with.

## Results
- Handles 2,000 pings/s on a 2 vCPU VM (load test in /bench, illustrative setup)
- p95 alert latency 1.2 s

## Decisions
- Postgres + PostGIS over a time-series DB: team already runs Postgres (see docs/adr-001.md)

## Limitations
- No multi-region failover; single-node queue.
```

### Example 2: a first open-source contribution workflow

```bash
gh repo fork owner/project --clone     # fork and clone
cd project && git switch -c fix-typo-in-docs
# edit docs, run the project's test/lint command from CONTRIBUTING
git commit -am "docs: fix incorrect flag name in install guide"
git push -u origin fix-typo-in-docs
gh pr create --fill                    # then respond to review within a day or two
```

### Example 3: a cold outreach message that gets replies

```text
Hi Priya, I used your cache library in a project last month and hit a
race when two writers refresh the same key. I wrote a failing test and a
possible fix: <link to PR draft>. Before I polish it, does this direction
match how you'd handle it? Thanks for maintaining it.
```

## Pitfalls

- Tutorial clones as the whole portfolio; they signal that you can follow instructions only.
- Dozens of half-finished repos with empty READMEs; archive or hide them.
- "Hacktoberfest-style" drive-by PRs of trivial or generated changes that waste maintainers' time and can hurt your reputation.
- Committing secrets or personal data into a public repo; use environment variables and a secret scanner.
- Posting only when job hunting. Visibility built over a year is far stronger than a two-week burst.
- Overclaiming on a CV or profile. Interviewers will probe every line; you must be able to defend it.
- Treating followers as the goal. Depth with a small relevant audience, including hiring managers, beats broad vanity metrics.

> **Note:** If your employer's code is private, you can still show skills through side projects, sanitised write-ups of problems (no confidential details), and talks approved by your company.

## Revision questions

<details>
<summary>What makes a portfolio project stronger than a typical tutorial clone?</summary>

A real problem or user, evidence of engineering practice (tests, CI, deployment, observability), documented design decisions and limitations, and measurable results. It demonstrates judgement and follow-through, not just the ability to follow steps.

</details>

<details>
<summary>How would you make your first open-source contribution?</summary>

Choose a project you use, read the contributing guide, pick a labelled starter issue or a docs fix, ask or comment before big changes, submit a small, tested PR with a clear description, and respond promptly to review feedback.

</details>

<details>
<summary>Besides code, how can you contribute to open source?</summary>

Documentation, minimal bug reproductions, issue triage, tests, CI improvements, translation, answering questions, and reviewing PRs.

</details>

<details>
<summary>An interviewer asks about your AI-assisted portfolio project. What do you do?</summary>

Be open about how you used AI, then demonstrate ownership: explain the architecture, why alternatives were rejected, how you tested it, and live-debug or modify part of it. Ownership of the design and the ability to change it is the real signal.

</details>

<details>
<summary>Why are weak ties valuable in a job search?</summary>

Acquaintances move in different circles than close contacts, so they surface opportunities and introductions you would not otherwise hear about. A periodic useful touchpoint keeps those ties warm.

</details>

## Related

- [[software-engineering/resume-and-job-search]] for turning evidence into a CV and an application strategy
- [[learning-how-to-learn]] for the learn-in-public loop
- [[career-strategy-negotiation]] for how visibility feeds offers
- [[software-engineering/code-review-collaboration]] for the collaboration skills OSS tests
- [[software-engineering/git-advanced]] for the Git workflow behind pull requests
- [[communication-for-engineers]] for writing well
- [[ai-resilient-roles]] for choosing what to showcase
