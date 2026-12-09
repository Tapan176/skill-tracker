---
title: "Systems thinking and engineering judgement"
summary: "Seeing second-order effects, analysing trade-offs, separating reversible from irreversible decisions, recording choices in ADRs and developing taste. The judgement layer that reviews what AI generates."
parent: durable-skills-map
order: 20
level: intermediate
tags: [career, judgement, architecture, decisions]
updated: 2026-12-08
sources:
  - https://adr.github.io/
  - https://www.cognitect.com/blog/2011/11/15/documenting-architecture-decisions
  - https://www.thoughtworks.com/radar/techniques/lightweight-architecture-decision-records
  - https://martinfowler.com/architecture/
  - https://www.aboutamazon.com/news/company-news/2016-letter-to-shareholders
---

## TL;DR

**Judgement** is choosing well under uncertainty: seeing how a change ripples through a system, comparing options against explicit criteria, treating one-way doors with more care than two-way doors, and writing the decision down. AI tools can propose many options quickly, but someone must pick, defend and live with the choice.

## Core idea

### What systems thinking means for engineers

A **system** is a set of parts plus the connections between them. **Systems thinking** is reasoning about the whole: feedback loops, delays, bottlenecks, and how a local change moves elsewhere. Software examples:

- Adding retries to fix a flaky call increases load on the already struggling dependency (a **retry storm**), which makes it flakier.
- Making a build faster lets people merge more often, which increases load on the test environment.
- Adding an index speeds reads and slows writes and consumes disk.

Two loop types explain most surprises:

- **Reinforcing loop**: change amplifies itself (more users, more data, better recommendations, more users; or technical debt makes changes slower, which creates more shortcuts).
- **Balancing loop**: change triggers a correction (autoscaling adds servers when CPU rises, lowering CPU).

```mermaid
flowchart LR
  A["Service slows"] --> B["Clients retry"]
  B --> C["More load"]
  C --> A
  D["Circuit breaker opens"] -. "breaks the loop" .-> B
```

### Second-order effects

A **first-order effect** is the immediate result ("the page is faster"). A **second-order effect** is the consequence of that consequence ("more users stay, so database load rises 30%, so we hit connection limits"). A habit to build: after proposing a change, ask "and then what?" at least twice, and "who else is affected?" once.

A practical checklist for any change:

1. What does this make easier? What does it make harder?
2. Who operates it at 3 a.m.?
3. What happens at 10x load, and at zero load?
4. What happens when its dependency is down or slow?
5. What does it cost per month, and who pays?
6. How do we undo it?
7. What new failure modes does it add (see [[backend/resilience-patterns]])?

### Trade-off analysis

Every design trades **quality attributes** (also called non-functional requirements): performance, availability, consistency, security, cost, simplicity, time to deliver, operability. Judgement is choosing which to favour, for this context, and being honest about the price.

A lightweight method:

1. State the decision and constraints (deadline, team size, existing stack, compliance).
2. List two to four real options, always including the boring one and "do nothing".
3. Choose three to five criteria that matter here and weight them.
4. Score or describe each option against each criterion.
5. Identify the key uncertainty and whether a cheap experiment (a **spike**) resolves it.
6. Decide, record, and set a review trigger ("revisit if traffic exceeds X").

### Reversible and irreversible decisions

A commonly used framing (popularised by Jeff Bezos as "one-way and two-way doors") separates:

| Type | Meaning | Examples | Approach |
| --- | --- | --- | --- |
| **Two-way door (reversible)** | Cheap to undo. | Library for an internal tool; a feature flag; a UI layout; a private function name. | Decide quickly, with whoever is closest to the work. Optimise for learning. |
| **One-way door (hard to reverse)** | Expensive or impossible to undo. | Public API shape; primary key type; database engine; data deletion; choosing a cloud vendor deeply; security model; legal commitments. | Slow down, gather input, prototype, write an ADR, plan migration. |

Reversibility is a spectrum and it can be engineered: feature flags, expand-and-contract migrations (see [[databases/zero-downtime-migrations]]), versioned APIs and canary releases turn one-way doors into two-way doors. A strong habit is to ask, "Can we make this more reversible cheaply?"

### Decision records: ADRs

An **Architecture Decision Record (ADR)** is a short document capturing one decision, its context and consequences. Teams keep them in the repository, numbered, immutable once accepted (a later ADR supersedes an earlier one). Format (Michael Nygard's original):

- **Title** and **Status** (proposed, accepted, deprecated, superseded by ADR-N).
- **Context**: forces at play, constraints.
- **Decision**: what we will do.
- **Consequences**: good and bad results, including follow-up work.

Why they matter: new joiners learn why the system is shaped as it is; you stop re-litigating; and when context changes you can see which assumptions expired. They also give AI agents useful context if kept in the repository.

### Judgement in an AI-assisted workflow

AI assistants generate plausible designs rapidly, and tend to produce the most common pattern rather than the best fit for your constraints. The human contribution:

- **Supply the constraints** the model cannot see: team skills, on-call load, budget, regulatory limits, organisational politics.
- **Challenge defaults**: why microservices? why a queue? what is the simplest thing that meets the requirement?
- **Detect hidden costs** in generated code: new dependencies, extra network hops, duplicated logic, unreviewed security assumptions.
- **Own the decision**: "the AI suggested it" is not a justification in a postmortem. See [[ai-productivity/reviewing-ai-code]].

### Taste

**Taste** is the trained instinct for what is simple, clear and fits the codebase. It is not mystical; it is pattern recognition built from reading lots of good and bad code, operating systems in production, and seeing designs age. Ways to build it:

- Read well-regarded code and design docs; compare with what you would have written.
- Do small post-implementation reviews: what did we get wrong, what would we change?
- Watch things fail: read postmortems (see [[production-ownership]]).
- Prefer deleting code, reducing concepts and naming things well.
- Ask senior colleagues "what would make you reject this?" in review.

Useful heuristics, each a prompt rather than a law: prefer boring technology; keep the number of moving parts low; make illegal states unrepresentable; optimise for the reader; choose the simplest design that meets the stated requirements and is easy to change; avoid premature abstraction (duplication is cheaper than the wrong abstraction).

## Explained simply

Think about moving a household. Choosing a sofa is a two-way door: if you hate it, sell it. Signing a 10-year lease is a one-way door: think hard first. Systems thinking is noticing that painting one room bright red also changes how the hallway looks, and that a bigger fridge needs a bigger power circuit. Judgement is deciding which of those effects matters for your family, and writing down why, so next year you remember.

## Example

### Example 1: a trade-off table for a real decision

Decision: how should the app deliver real-time notifications to 50,000 browser users?

| Criterion (weight) | Polling every 10 s | Server-Sent Events | WebSockets |
| --- | --- | --- | --- |
| Time to ship (high) | Very fast | Fast | Medium |
| Operational complexity (high) | Low | Medium (long-lived connections) | Higher (stateful, sticky sessions) |
| Latency (medium) | Up to 10 s | Sub-second | Sub-second |
| Bidirectional need (low here) | No | No | Yes |
| Cost at scale (medium) | High request volume | Fewer requests | Fewer requests, more memory |

Recommendation: SSE, because the need is one-way server-to-client; revisit if client-to-server real-time features appear. See [[realtime/server-sent-events]] and [[realtime/websockets-protocol]].

### Example 2: an ADR

```markdown
# ADR-014: Use SSE for in-app notifications

Status: Accepted (2026-12-01)

## Context
Users need notifications within about 2 seconds. Traffic is one-way. Team of four,
no dedicated infra engineer. Existing load balancer supports long-lived HTTP.

## Decision
Use Server-Sent Events from the notification service. Fall back to polling when
the connection fails.

## Consequences
+ Simpler than WebSockets; works through standard HTTP infrastructure.
+ Automatic reconnect built into the browser EventSource API.
- Connection limits per browser on HTTP/1.1 (about 6 per host); we require HTTP/2.
- If we add collaborative features, we will likely need WebSockets (supersede this ADR).

Review trigger: more than 200k concurrent connections, or any bidirectional feature.
```

### Example 3: second-order effects review of "add retries"

```text
Change: client retries failed payment-provider calls up to 5 times, no delay.

And then what?
1. Provider has a brownout -> every client retries 5x -> 5x load on a sick service.
2. Our threads stay blocked longer -> our thread pool saturates -> our API fails.
3. Non-idempotent calls may charge twice.

Adjusted design: 2 retries, exponential backoff with jitter, idempotency keys,
circuit breaker, retry budget (retries capped at 10% of traffic).
```

See [[backend/resilience-patterns]] and [[system-design/idempotency-exactly-once]].

## Pitfalls

- **Treating every decision as one-way.** Over-deliberating reversible choices slows the team; match effort to reversibility.
- **Treating one-way decisions as reversible.** Public APIs, data models and vendor lock-in are sticky; "we can change it later" is often false.
- **Resume-driven design.** Choosing technology to learn it or to look modern rather than to fit the problem.
- **Scoring theatre.** Weighted tables can launder a gut decision; if the numbers disagree with your intuition, investigate which one is missing something.
- **ADRs nobody reads.** Keep them short, link them from code and onboarding, and record rejected options and why.
- **Optimising a local metric.** Speeding up one stage that is not the bottleneck changes nothing end to end; find the constraint first.
- **Accepting AI-proposed architecture by default.** Models favour popular patterns; ask what simpler alternative exists.
- **Ignoring operating cost.** A design is also its on-call burden, bill and upgrade path.

> **Note:** "It depends" is a start, not an answer. Strong engineers finish the sentence: "it depends on read/write ratio and team size; given 95% reads and a team of four, I would choose X."

## Revision questions

<details>
<summary>What is the difference between a reversible and an irreversible decision, and how does it change your process?</summary>

A reversible (two-way door) decision is cheap to undo, so decide fast and learn. An irreversible (one-way door) decision, such as a public API or primary data model, is costly to undo, so gather input, prototype, document and plan migration. You can often make a decision more reversible with flags, versioning or expand-and-contract migrations.

</details>

<details>
<summary>What is a second-order effect? Give a software example.</summary>

It is a consequence of a consequence. Adding aggressive retries (first order: fewer visible failures) can multiply load on a struggling dependency (second order), deepening the outage. The habit is asking "and then what?" repeatedly.

</details>

<details>
<summary>What goes in an ADR, and why keep them in the repository?</summary>

Title, status, context, decision and consequences, plus review triggers. In the repository they version with the code, are discoverable by new joiners and agents, and show when assumptions have expired.

</details>

<details>
<summary>How would you evaluate two competing designs where both seem fine?</summary>

State constraints, list options including the boring one, choose weighted criteria for this context, identify the biggest uncertainty and run a cheap spike if possible, then decide and record a review trigger. Prefer the simpler or more reversible option when scores are close.

</details>

<details>
<summary>An AI assistant proposes a microservices architecture for a three-person team. What do you do?</summary>

Ask what requirement drives it, check team size, operational load and deployment needs, and compare with a modular monolith. Microservices add network failure modes, deployment complexity and on-call burden that a small team may not need. Decide on constraints, not on the model's default.

</details>

<details>
<summary>What is a feedback loop in a system? Name a reinforcing and a balancing example.</summary>

A loop where output affects input. Reinforcing: technical debt slows delivery, causing more shortcuts, causing more debt. Balancing: autoscaling adds capacity when CPU is high, bringing CPU back down.

</details>

## Related

- [[durable-skills-map]] for the full skill set
- [[problem-framing-product-thinking]] for choosing the problem before the design
- [[production-ownership]] for learning from failures
- [[software-engineering/software-architecture]] for architectural styles to choose between
- [[backend/architecture-styles]] for monolith, microservices and trade-offs
- [[backend/distributed-systems-cap]] for consistency and availability trade-offs
- [[ai-productivity/reviewing-ai-code]] for applying judgement to generated code
