---
title: "Debugging and production ownership"
summary: "Systematic debugging (hypotheses, bisect, observability), incident response roles, blameless postmortems, healthy on-call and owning reliability. Skills that matter most when generated code fails in production."
parent: durable-skills-map
order: 30
level: intermediate
tags: [career, debugging, incidents, reliability]
updated: 2026-12-09
sources:
  - https://sre.google/sre-book/effective-troubleshooting/
  - https://sre.google/sre-book/postmortem-culture/
  - https://sre.google/sre-book/managing-incidents/
  - https://git-scm.com/docs/git-bisect
  - https://dora.dev/capabilities/
  - https://www.atlassian.com/incident-management/handbook
---

## TL;DR

**Production ownership** means you are accountable for how your software behaves after it ships: you can find out when it is broken, diagnose it systematically, restore service, and make sure the same failure does not recur. AI can write code faster than people can understand it, so the person who can debug an unfamiliar system under pressure is increasingly the scarce one.

## Explained simply

### The problem, before any jargon

Shipping code is not the end of the job. Live software meets things no test imagined: a slow partner service, odd data, a traffic spike, a changed setting. Then users cannot pay or sign in, and every minute costs money and trust. Someone has to notice, figure out what is wrong in a system they may only half know, get users working again, and make sure it does not happen the same way twice.

**Production ownership** is the name for taking on that whole job. **Production** just means the live system real users touch (as opposed to your laptop or a test copy). Owning it means you do not stop caring at "merged". With AI tools writing code faster than anyone reads it, the person who can calmly work out why it broke is increasingly valuable.

### The picture to keep in your head

Think of a building with a fire alarm, and you are on the building's safety team.

- A **bug** (or defect) is a fault in the wiring. **Debugging** is the detective work of finding which wire is faulty. A good detective writes down facts, lists suspects, and checks the cheapest suspects first instead of accusing the first one that comes to mind.
- The fire alarm is an **alert**: an automatic message that fires when something users would feel (lots of errors, very slow pages) crosses a line. Alerts are built on **observability**, which is how well you can tell what is happening inside the building from the outside: **logs** (a diary of individual events), **metrics** (numbers over time, like "errors per minute") and **traces** (the path one request took through several services, with timings).
- Being **on-call** means your phone is the one the alarm rings this week. Teams take turns in a **rotation**.
- An actual fire is an **incident**: an unplanned event that makes the service worse for users. The first job in a fire is to get people out, not to find who left the toaster on. In software that is **mitigation**: restore service quickly, usually by undoing the last change (a **rollback**), switching a feature off, or adding capacity. Understanding comes after.
- In a big fire, people take separate jobs. The **incident commander** coordinates and decides but does not fight the fire personally. The **operations lead** has hands on the hose (the keyboard). The **communications lead** keeps the people outside informed. The **scribe** writes down what happened and when.
- After the fire, the inspector writes a report: a **postmortem**. A **blameless** postmortem asks "why did the alarm ring late and why were the exits blocked?" rather than "whose fault was it?", because people who fear punishment hide the facts you need.

The analogy breaks in one useful way: a building fire is obvious, while many software failures are partial. Often only some users, some requests or some servers are affected, which is exactly what makes the detective work necessary.

### Step by step: a checkout failure on a Thursday afternoon

Here is the realistic scenario used later on this page. You are on-call for an online shop.

1. **14:02, the alert fires.** The checkout error rate is 12%. The team's target is under 1%. In plain terms, about 1 in 8 orders is failing. You acknowledge the page so others know someone is on it.
2. **14:03, judge size and declare.** Users are losing orders, so this is a real incident. You declare it, pick a severity level (a label such as SEV2 that decides who else is paged and how often updates go out), and ask a colleague to act as incident commander so you can focus on the system.
3. **14:05, ask "what changed?"** Most incidents follow a change. You check: a new version, v412, was deployed at 13:55, seven minutes before the alert. No configuration changed.
4. **14:07, form one hypothesis and test it cheaply.** Hypothesis: v412 has a bug. Cheapest test: are the errors coming only from servers running v412? You filter the logs by version. Yes, every error comes from v412.
5. **14:09, mitigate before fully understanding.** You do not yet know which line is wrong, and you do not need to. You roll back to v411 because it is the fastest and most reversible fix. The communications lead posts a status update.
6. **14:14, confirm recovery.** The error rate drops to 0.4%, back under target. The incident is mitigated. Total user impact: 13:55 to 14:14, about 19 minutes.
7. **Afterwards, find the cause.** Now there is time to debug properly. You reproduce the failure with a test, then discover that a missing coupon code was not handled. If you could not see it by reading the change, you could use **`git bisect`**, a git command that binary-searches the history between a known good version and a bad one. Each test run halves the suspects, so about 1,000 commits take only about 10 runs.
8. **Write the postmortem.** It records the timeline, the impact, and several **contributing factors**: the coupon bug itself, a test rollout (the **canary**, a small slice of traffic that gets the new version first) that never exercised coupons, and an alert that took 7 minutes to fire. Each fix becomes an **action item** with a named owner and a due date.

### How good debugging differs from guessing

Guessing means changing several things at once and hoping. That destroys evidence: if the problem goes away, you do not know which change fixed it. Systematic debugging is a loop. Describe the symptom precisely (expected versus actual, since when, who is affected). Reproduce it if you can. Pick the most likely and cheapest hypothesis, change one thing, observe, write it down, repeat. When stuck, cut the problem in half: is the fault before or after this point in the system? Then fix the cause, not just the symptom, and add a test and an alert so it would be caught next time.

### Keeping on-call sustainable

Being paged all night by alarms that mean nothing teaches people to ignore alarms. Healthy teams keep only **actionable alerts**, write a **runbook** for each one (a short page saying what it means and what to try), and share the load fairly. Many teams also set a **service level objective (SLO)**, a reliability target such as "99.9% of requests succeed over 30 days". The leftover 0.1% is the **error budget**: while there is budget left, the team ships features; once it is spent, reliability work comes first.

### When you will meet this

- Your first on-call rotation, where you are expected to acknowledge pages, follow runbooks and escalate early.
- A bug report that says "only in production" or "only for some users", which calls for evidence and comparison, not guesses.
- A regression after a release, where rollback first and `git bisect` later is the standard move.
- An incident review meeting, where you will be asked for a timeline and contributing factors, not a culprit.
- Code an AI agent wrote: read it, reproduce the bug with a failing test, and ask for logs or traces as evidence before accepting any explanation.

## Core idea

### Why this is a durable skill

Code review and tests catch many defects, but real systems fail through interactions: a slow dependency, a bad deploy, a data shape nobody anticipated, a quota. Someone has to reason from symptoms to cause in a system they may not have written (and, with generated code, may not have read line by line). Evidence points to risk here: the 2025 DORA report on AI-assisted development (Google Cloud, 2025) describes AI as an amplifier of existing practices, benefiting teams with strong delivery foundations and exposing weaknesses in those without. Treat that as one data point rather than a law.

### Systematic debugging

**Debugging** is the process of finding and fixing the cause of a defect. The method matters more than the tool.

```mermaid
flowchart TD
  A["Observe symptom"] --> B["Reproduce or capture evidence"]
  B --> C["Form hypothesis"]
  C --> D["Design cheapest test"]
  D --> E{"Hypothesis confirmed?"}
  E -- "No" --> C
  E -- "Yes" --> F["Fix root cause"]
  F --> G["Add test and monitoring"]
```

Core habits:

1. **Make it observable.** Write down exactly what is wrong: expected vs actual, when it started, scope (all users or some?), and what changed.
2. **Reproduce.** A failing test or script beats a theory. If you cannot reproduce, collect more data (logs, traces, a debug flag) instead of guessing.
3. **Hypothesise and test one thing at a time.** Rank hypotheses by likelihood and cost to test. Change one variable, observe, record.
4. **Ask what changed.** Deploys, config, feature flags, traffic, data, dependencies, certificates and clocks explain most incidents.
5. **Shrink the search space.** Binary-search the system: is the problem before or after this boundary?
6. **Fix the cause, not the symptom.** Then ask why the system allowed it.

### Debugging techniques (types)

| Technique | What it is | Example | Use when |
| --- | --- | --- | --- |
| **Reproduce and minimise** | Reduce the failing case to the smallest input or code. | Strip a 200-line failing request to 3 fields. | You can trigger the bug. |
| **`git bisect`** | Binary search through commits to find the one that introduced a bug. | `git bisect start; git bisect bad; git bisect good v2.3` | A regression with a known good version. |
| **Print / log debugging** | Add targeted logging. | Log inputs and branch taken. | Quick, and fine in distributed systems. |
| **Interactive debugger** | Step through with breakpoints. | pdb, Chrome DevTools, delve. | Local, deterministic logic bugs. |
| **Rubber-duck / writing it down** | Explain the problem aloud or in writing. | Draft the bug report. | You are stuck in assumptions. |
| **Differential debugging** | Compare working vs failing (environment, version, user). | Diff two config files. | "Works on my machine". |
| **Tracing and profiling** | Follow a request across services; sample CPU/memory. | OpenTelemetry trace, flame graph. | Latency, resource problems. |
| **Delta debugging / fuzzing** | Automatically shrink inputs or generate many. | Property-based test shrinks to minimal case. | Input-dependent failures. |
| **Post-mortem debugging** | Analyse a core dump or heap snapshot. | Thread dump of a hung JVM. | Failure cannot be reproduced live. |

### Observability for debugging

**Observability** is how well you can infer internal state from outputs. The three common signals:

- **Logs**: discrete events. Structure them (JSON) with request IDs.
- **Metrics**: numeric time series (rate, errors, duration; the RED method) and saturation (USE method for resources).
- **Traces**: a request's path across services with timing.

Good practice: a **correlation ID** on every request, dashboards for the golden signals (latency, traffic, errors, saturation), and alerts on symptoms users feel rather than on every cause. Details in [[backend/observability]], [[devops/monitoring-alerting]] and [[devops/logging-stack]].

### Incident response

An **incident** is an unplanned event that degrades service. The goal is to **restore service first** (mitigate), then understand. Mitigations include rollback, feature-flag off, failover, scaling up, rate limiting or shedding load.

Typical roles in a larger incident (names vary by company):

| Role | Responsibility |
| --- | --- |
| **Incident commander (IC)** | Coordinates, makes decisions, delegates; does not debug. |
| **Operations / tech lead** | Hands on keyboard: investigates and applies fixes. |
| **Communications lead** | Updates stakeholders and the status page on a regular cadence. |
| **Scribe** | Keeps a timestamped log of facts and actions. |

Severity levels (SEV1 to SEV4 or similar) set who is paged and how often updates go out. A good first response: declare the incident, assign roles, state the impact, mitigate, communicate every 15-30 minutes, and avoid heroics without a plan. See [[devops/sre-incidents]].

```mermaid
stateDiagram-v2
  [*] --> Detected
  Detected --> Triage
  Triage --> Mitigating
  Mitigating --> Resolved
  Resolved --> Postmortem
  Postmortem --> [*]
```

### Postmortems

A **postmortem** (or incident review) is a written analysis of what happened, why, and how to prevent recurrence. The **blameless** approach, described in Google's SRE book, focuses on systems and process rather than individuals, assuming people acted reasonably with the information they had. That is not the same as no accountability; it moves accountability to fixing causes.

Sections: summary, impact (users, duration, money), timeline, root cause(s) and contributing factors, what went well, what went badly, where we got lucky, and **action items** with owners and dates. Prefer "contributing factors" over single root cause: real failures usually have several. Techniques: five whys, fault-tree or timeline analysis.

### On-call and reliability ownership

**On-call** means being the person paged when production breaks, usually in a rotation. Healthy on-call practices:

- **Runbooks** for every alert: what it means, how to check, how to mitigate.
- **Actionable alerts only**; delete noisy ones. Track pages per shift.
- **Handoffs and rest**: compensate and limit load; a burned-out rotation produces worse incidents.
- **Error budgets** and **SLOs**: a Service Level Objective (for example 99.9% of requests succeed over 30 days) sets how much unreliability is acceptable; the remaining error budget decides whether to ship features or fix reliability.
- **Ownership by the builders**: the team that writes a service operates it ("you build it, you run it"), which aligns incentives.

### Reliability as a career lever

Employers value engineers who reduce incident frequency and recovery time because outages cost money and trust. Keep evidence: incidents led, MTTR (mean time to restore) improvements, alerts removed, runbooks written, load tests that exposed limits. See [[ai-resilient-roles]] for SRE, platform and related roles.

### Debugging AI-generated code

- Read it. Do not debug code you have not understood; ask the agent to explain, then verify yourself.
- Reproduce with a failing test first, then let the agent propose a fix, then confirm the test passes and nothing else broke.
- Watch for plausible-but-wrong behaviour: swallowed errors, invented API parameters, missing edge cases, hidden N+1 queries.
- Make agents show evidence (logs, query plans) rather than assert causes.

See [[ai-productivity/reviewing-ai-code]] and [[ai-productivity/agentic-coding-workflow]].

## Example

### Example 1: finding a regression with git bisect

```bash
git bisect start
git bisect bad                 # current commit has the bug
git bisect good v2.3.0         # last known good release
# git checks out a middle commit; run your test, then mark it:
npm test -- checkout.spec.ts && git bisect good || git bisect bad
# or automate it entirely:
git bisect run npm test -- checkout.spec.ts
# Output ends with: "<sha> is the first bad commit"
git bisect reset               # return to your original branch
```

With 1,000 commits between good and bad, bisect needs about 10 test runs (log2 of 1000).

### Example 2: a hypothesis log during an incident

```text
14:02 Alert: checkout error rate 12% (SLO is under 1%). Impact: ~1 in 8 orders fail.
14:05 Changed recently? Deploy v412 at 13:55 (yes), config change (no).
14:07 H1: v412 bug. Test: errors only on v412 pods? Yes, all errors from v412.
14:09 Mitigation: roll back to v411. Rationale: fastest, reversible.
14:14 Error rate back to 0.4%. Incident mitigated. Open postmortem.
14:30 Follow-up: why did canary not catch it? Canary traffic was 1% and the failing
      path needs a coupon code. Action: add coupon scenario to canary checks.
```

### Example 3: postmortem skeleton

```markdown
# Postmortem: checkout failures 2026-12-05 (SEV2)
Summary: 13:55-14:14 UTC, 12% of checkouts failed after deploy v412.
Impact: ~340 failed orders, estimated revenue at risk (illustrative) 18k USD.
Timeline: (timestamps from the incident log)
Contributing factors: (1) null coupon field unhandled; (2) canary lacked coupon path;
  (3) alert fired 7 min after start because of a 10-min window.
What went well: rollback in 5 min, clear roles.
Where we got lucky: payment provider retries hid duplicate charges.
Action items: add coupon test (owner A, due 12-12); shorten alert window (owner B, 12-10).
```

## Pitfalls

- **Debugging by random change.** Changing several things at once destroys evidence; change one thing and log it.
- **Skipping reproduction.** Fixing something you cannot reproduce means you cannot know it is fixed.
- **Investigating before mitigating.** During user-facing impact, roll back or disable first and diagnose after.
- **Blame in postmortems.** If people fear punishment they hide information; ask "how did the system allow this?"
- **Action items without owners or dates.** They rot; track them like any other work.
- **Alert fatigue.** Noisy pages train people to ignore them; fix or delete the alert.
- **Hero culture.** One person who always saves the day is a single point of failure; share runbooks and rotate.
- **Trusting an AI's diagnosis without evidence.** Ask for the query, log line or trace that supports the claim.

> **Note:** Never debug production data or paste logs into external AI tools without checking your company's data policy. Logs often contain personal data and secrets; see [[ai-productivity/ai-safety-privacy-users]].

## Revision questions

<details>
<summary>Walk me through how you would debug a bug that only occurs in production.</summary>

Gather evidence: error messages, timing, scope, what changed (deploy, config, data, traffic). Form ranked hypotheses and test the cheapest first using logs, metrics and traces. Compare failing and healthy instances. Reproduce in staging with production-like data if possible, or add targeted instrumentation. Mitigate if users are impacted, then fix the cause and add a test and alert.

</details>

<details>
<summary>How does git bisect work and when would you use it?</summary>

It binary-searches the commit history between a known good and known bad commit, checking out midpoints until it finds the first bad commit, in about log2(n) steps. Use it for regressions where a test or script can classify a commit as good or bad; `git bisect run` automates it.

</details>

<details>
<summary>What are the first five minutes of a major incident?</summary>

Acknowledge the page, assess impact and severity, declare the incident and assign roles (commander, ops, communications, scribe), look at recent changes, and pick the safest mitigation, often rollback. Post the first status update and set a cadence.

</details>

<details>
<summary>What makes a postmortem blameless, and why does it matter?</summary>

It examines how the system, tooling and process allowed the failure instead of who erred, assuming good intent. People then share information openly, which yields accurate timelines and better fixes. It still produces owned, dated action items.

</details>

<details>
<summary>What are SLOs and error budgets?</summary>

An SLO is a target for a service-level indicator, such as 99.9% of requests succeed over 30 days. The error budget is the allowed failure (0.1%). If the budget is spent, the team prioritises reliability work over new features.

</details>

<details>
<summary>How do you debug code an AI agent wrote that you do not fully understand?</summary>

Understand it first by reading and asking for an explanation you verify. Write a failing test that captures the bug, let the agent propose a fix, confirm with tests, and check for side effects. Demand evidence for causal claims rather than accepting a confident story.

</details>

## Related

- [[durable-skills-map]] for the larger skill picture
- [[devops/sre-incidents]] for the SRE view of incidents and SLOs
- [[devops/monitoring-alerting]] for alerts and dashboards
- [[backend/observability]] for logs, metrics and traces
- [[software-engineering/git-advanced]] for bisect and history tools
- [[ai-productivity/reviewing-ai-code]] for verifying generated code
- [[ai-resilient-roles]] for SRE and platform careers
