---
title: "Research and fact-checking with AI"
summary: "How to use AI for research without being fooled by it: deep research modes, search-grounded answers, citations, claim verification, comparing sources and reading papers and docs with an assistant."
parent: null
order: 50
level: beginner
tags: [ai, research, verification]
updated: 2026-12-08
sources:
  - https://www.anthropic.com/news/research
  - https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-search-tool
  - https://academy.claude.com/courses/ai-capabilities-and-limitations
  - https://academy.claude.com/courses/ai-fluency-framework-foundations
---

## TL;DR

AI can compress hours of reading into minutes, but a fluent answer is not a verified answer. Use plain chat for things the model knows well, **search-grounded** answers for anything recent, and **deep research** modes for broad questions that need many sources. Then verify: open the cited sources, check that they actually say what the answer claims, and cross-check anything that matters with a second independent source.

## Core idea

### Why AI research needs a different discipline

A language model is trained on a snapshot of text and produces the most plausible continuation. It does not look facts up unless it is given a tool to do so. This creates three failure modes you must keep in mind:

- **Hallucination**: the model states something false in a confident tone, such as a paper that does not exist, an API flag that was never added, or a wrong date. Hallucinations are most common for obscure, very recent or very specific facts (exact numbers, version numbers, quotes, citations).
- **Staleness**: the model's built-in knowledge has a **training cutoff**. Anything newer (a library release, a pricing change, a CVE) is unknown unless the model searches.
- **Citation laundering**: even when a tool attaches links, the link may not support the sentence it is attached to. The citation looks like proof but is not.

The goal of a research workflow is to use the model as a fast reader and organiser while keeping yourself as the judge of truth.

### The four modes of AI-assisted research

| Mode | What it does | Good for | Weak at |
| --- | --- | --- | --- |
| **Plain chat (no tools)** | Answers from training data only | Stable concepts (what is a B-tree), brainstorming search terms, explaining a text you pasted | Recent facts, exact figures, citations |
| **Search-grounded chat** | Runs a few web searches, reads the top results, answers with links | Quick current facts, "what changed in version X", finding the official doc | Deep comparisons, long-tail sources |
| **Deep research** | An agent that plans, runs many searches and page reads over several minutes, then writes a long cited report | Market or technology surveys, "compare five options", literature scans | Questions needing paywalled or private data; can pad with weak sources |
| **Document-grounded** | You upload PDFs, papers, docs or a repo and the model answers only from them | Reading a paper, summarising a contract or spec, Q&A over your notes | Anything outside the uploaded material |

Most major assistants (Claude, ChatGPT, Gemini, Perplexity and others) offer all four in some form, under different names and plan tiers. Product names and limits change often, so check the current feature list of the tool you use (as of December 2026).

### How a deep research run works

Under the hood a deep research mode is an **agent loop**: the model breaks your question into sub-questions, searches, reads pages, notes what is missing, searches again, and finally synthesises a report. See [[ai-engineering/agents]] for the general pattern.

```mermaid
flowchart TD
  Q["Your question"] --> P["Plan sub-questions"]
  P --> S["Search and read pages"]
  S --> G{"Enough evidence?"}
  G -- "No" --> P
  G -- "Yes" --> R["Write cited report"]
  R --> V["You verify key claims"]
```

Because the loop is autonomous, the quality of the output depends heavily on the brief you give it: a vague question yields a vague survey.

### Writing a good research brief

A strong brief states:

1. **The decision or purpose** ("I must choose a message broker for a team of four").
2. **Scope** (time range, regions, which kinds of sources count).
3. **Source preferences** (official docs, RFCs, peer-reviewed papers, engineering blogs of the vendor's competitors, not marketing pages).
4. **Output shape** (a table with columns, a recommendation, a list of open questions).
5. **What you already know** so it skips basics.
6. **How to express uncertainty** ("mark claims that only one source supports").

### Citations: what they do and do not prove

A **citation** is a pointer from a claim to a source. Check three things:

- **Existence**: does the URL load and is it the page described? Fabricated links are rarer in search-grounded tools than in plain chat, but they still occur.
- **Support**: does the page actually say this? Search the page for the key number or phrase.
- **Quality**: is the source primary (the vendor's own docs, the RFC, the original paper) or a secondary blog that copied another blog? Prefer primary sources.

### Verifying claims: a practical hierarchy

From strongest to weakest evidence:

1. **Run it.** For technical claims, execute the code, run the command, read the changelog of the exact version. A claim you can test beats any citation.
2. **Primary source.** Official documentation, specification, source code, original paper.
3. **Two independent secondary sources** that do not cite each other.
4. **A single secondary source.**
5. **The model's unsupported statement.** Treat as a lead, not a fact.

### Comparing sources

When sources disagree, resist the urge to let the model "average" them. Ask it to build a **claim matrix**: rows are claims, columns are sources, cells say supports, contradicts or silent. Disagreements then become visible and you can decide which source is more authoritative (newer, primary, closer to the system being described).

### Reading papers and documentation with AI

Useful patterns:

- **Layered reading**: first ask for a one-paragraph summary and the paper's claimed contribution; then ask for the method; then read the original section yourself; then ask what the limitations are.
- **Glossary pass**: ask for every term the paper assumes you know, with a one-line definition, before you read.
- **Question the evidence**: "What experiment supports claim X? What would falsify it? Which baselines were compared?"
- **Docs navigation**: paste or attach the relevant docs page and ask the model to answer only from it, quoting the sentence used. This is far more reliable than asking from memory.
- **Version pinning**: always state the version you use ("Next.js 16, React 19") so the model does not answer for an older release.

### Types of research tasks and the right tool

| Task type | Example | Best mode | Verification step |
| --- | --- | --- | --- |
| Fact lookup | "What is the max request size for X API?" | Search-grounded | Open the official docs page |
| Concept learning | "Explain consensus" | Plain chat, then docs | Re-explain in your own words |
| Technology comparison | "Postgres vs MySQL for our workload" | Deep research | Claim matrix, benchmark on your data |
| Literature scan | "Recent work on retrieval evaluation" | Deep research plus academic search | Read abstracts of cited papers yourself |
| Document Q&A | "What does clause 7 of this contract mean?" | Document-grounded | Ask for the quoted passage |
| Debugging an error | "What causes this stack trace?" | Search-grounded plus your code | Reproduce and test the fix |
| Fact-checking a claim you saw | "Is it true that ...?" | Search-grounded | Find the original, not the retelling |

## Explained simply

Think of an AI assistant as a very fast research intern who has read a huge amount but sometimes remembers things wrong and is too polite to say "I am not sure". A good manager gives the intern a clear brief, asks for sources, and spot-checks the work, especially the parts the final decision depends on. You do not re-do all the work; you check the load-bearing claims.

A useful habit is the **two-pass method**. Pass one is exploration: let the AI map the territory, list the key terms, and propose the main options. Pass two is verification: take the five or six claims your decision rests on and confirm each one against a primary source.

## Example

### 1. A research brief for deep research

```text
Goal: choose a managed queue for a 4-person team, ~200 messages/sec, at-least-once delivery.
Scope: AWS SQS, Google Pub/Sub, RabbitMQ (managed), Kafka (managed). Status as of December 2026.
Sources: official docs and pricing pages first; engineering blogs second; ignore vendor comparison pages.
Output: a table (delivery guarantees, ordering, max message size, ops burden, pricing model),
then a recommendation with the top 3 risks.
Mark every claim supported by only one source with [single-source].
List what you could not verify.
```

### 2. A claim matrix prompt

```text
Here are three articles (pasted below) about Redis licensing.
Build a table: rows = distinct factual claims, columns = Article A, B, C,
cells = "supports", "contradicts" or "silent", with a short quote.
Then list claims where the articles disagree and say which primary source
(licence text, official announcement) would settle each one.
```

### 3. A verification session on a model's answer

Suppose an assistant says: "In version 5.2 the library added a `retry_on_timeout` flag." You verify instead of trusting.

```bash
# Pin the exact version and search the real package, not memory
pip install "somelib==5.2.0"
python - <<'PY'
import somelib, inspect
print(somelib.__version__)
# Check the signature of the function the claim is about
print(inspect.signature(somelib.Client.__init__))
PY
# Expected: the parameter list. If retry_on_timeout is absent, the claim is false.
```

If the flag is missing, ask the assistant to cite the changelog entry. If it cannot, discard the claim. This 30-second test is the cheapest and strongest form of verification.

## Pitfalls

- **Trusting a citation without opening it.** The link may be real but unrelated to the sentence. Search the page for the specific number or phrase.
- **Asking for facts that the model cannot know.** Private company details, last week's release or exact statistics invite invention. Use a grounded mode or a primary source.
- **Leading questions.** "Why is X better than Y?" biases the answer. Ask "Compare X and Y, including cases where Y wins."
- **Sycophancy.** Models often agree with your stated hypothesis. Ask for the strongest counter-argument explicitly.
- **Single-source reliance in deep reports.** Long reports look authoritative but may rest on one blog. Ask which claims are single-source.
- **Pasting secrets or private data into a research tool.** Check your workplace policy first; see [[ai-safety-privacy-users]].
- **Skipping the date.** Pricing, limits and versions change. Record "as of" dates in your notes.
- **Using AI summaries instead of reading the part that matters.** Summaries drop caveats. Read the original method, limits and footnotes of anything you will act on.

> **Note:** Fluency is not accuracy. The more polished the report, the more tempting it is to skip verification. Verify in proportion to the cost of being wrong: a trivia question needs none, a production architecture decision needs the full hierarchy.

## Revision questions

<details>
<summary>What are the main ways an AI research answer can be wrong, and how does each mode (plain, search-grounded, deep research) change the risk?</summary>

The main failures are hallucination (invented facts), staleness (training cutoff) and misattributed citations. Plain chat is exposed to all three. Search-grounded chat reduces staleness and invention but can still misread or misquote the page. Deep research widens coverage but can rely on weak or single sources and produces long text that is tempting to trust. In every mode you still verify the load-bearing claims.

</details>

<details>
<summary>You get a deep research report with 30 citations. How do you decide what to trust?</summary>

Triage by impact. Identify the handful of claims the decision depends on, open their sources, confirm the page actually states the claim, and prefer primary sources (docs, specs, papers). Ask the tool which claims rest on a single source, cross-check those with an independent source, and test technical claims by running code or reading the changelog for the exact version.

</details>

<details>
<summary>Why is "paste the docs page and ask from it" more reliable than asking from memory?</summary>

The answer is grounded in text you supplied, so the model is summarising rather than recalling. You can require it to quote the supporting sentence, which makes verification quick. It also fixes the version problem, because the page is the version you chose.

</details>

<details>
<summary>What is a claim matrix and when would you use it?</summary>

A table with claims as rows and sources as columns, where each cell records supports, contradicts or silent. Use it when sources disagree or when synthesising several articles; it exposes conflicts that a blended summary would hide and shows which claims have only one supporter.

</details>

<details>
<summary>How would you fact-check a claim like "library X added feature Y in version Z"?</summary>

Install or open exactly version Z and test the feature, or read the official changelog or release notes for that version. Only if neither is possible, look for two independent secondary sources. Treat the model's statement as a lead until one of these confirms it.

</details>

## Related

- [[ai-for-learning]] for using the same techniques to learn rather than to decide
- [[ai-safety-privacy-users]] for what you may paste into research tools
- [[ai-tools-landscape]] for which products offer which research modes
- [[prompting-everyday-work]] for writing better briefs
- [[ai-engineering/agents]] for how deep research agents work internally
- [[ai-engineering/ai-fluency]] for the broader framework of discernment
- [[ai-engineering/rag]] for how grounded answers are built
