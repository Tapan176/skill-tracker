---
title: "SRE and incident response"
summary: "How Site Reliability Engineering keeps services reliable: error budgets as a decision tool, toil reduction, sustainable on-call, runbooks, a calm incident process with clear roles, and blameless postmortems that actually prevent repeats."
parent: null
order: 110
level: advanced
tags: [devops]
updated: 2026-12-06
sources:
  - https://sre.google/sre-book/table-of-contents/
  - https://sre.google/workbook/table-of-contents/
  - https://sre.google/sre-book/managing-incidents/
  - https://sre.google/sre-book/postmortem-culture/
  - https://sre.google/workbook/error-budget-policy/
  - https://sre.google/sre-book/eliminating-toil/
  - https://response.pagerduty.com/
  - https://www.atlassian.com/incident-management/handbook
  - https://dora.dev/guides/dora-metrics-four-keys/
---

## TL;DR

**Site Reliability Engineering (SRE)** treats operations as a software problem: define how reliable a service must be (**SLOs**), spend the remaining **error budget** on shipping changes, and automate away repetitive manual work (**toil**). When things break, a structured **incident response** with named roles (incident commander, communications, operations) restores service fast; **runbooks** tell the on-call engineer what to do; and a **blameless postmortem** finds the system weaknesses that allowed the failure and turns them into tracked action items.

## Core idea

### What SRE is

SRE started at Google in 2003, when Ben Treynor Sloss asked what would happen if software engineers designed an operations function. Its main ideas:

- **Reliability is a feature with a target**, not "as much as possible". 100% is the wrong goal: it is impossibly expensive, users cannot tell 99.99% from 100% through their own flaky Wi-Fi, and it would freeze all change.
- **SLOs and error budgets** decide between speed and stability with data instead of arguments.
- **Toil** (manual, repetitive, automatable work that scales with traffic and has no lasting value, like restarting a stuck job by hand every week) is capped, Google suggests at around 50% of an SRE's time, so the rest goes into engineering that removes it.
- **Blameless culture**: people do not cause outages; systems that allow a single mistake to cause an outage do.

SRE overlaps heavily with DevOps; a common summary is "SRE is a concrete implementation of DevOps principles".

### SLOs and error budget policy

You met **SLI**, **SLO** and **error budget** in [[monitoring-alerting]]. SRE adds an **error budget policy**: a written agreement, signed by product and engineering, about what happens as the budget is used. For example:

| Budget remaining (30 days) | Action |
| --- | --- |
| More than 50% | Ship normally, experiments welcome |
| 25 to 50% | Extra review for risky changes |
| Less than 25% | Only low-risk changes, reliability work prioritised |
| Exhausted | Feature freeze except fixes and reliability, until back within SLO |

This turns "should we slow down?" into a pre-agreed rule.

### On-call

**On-call** means an engineer is reachable (paged by a tool such as PagerDuty, Opsgenie, incident.io or Grafana OnCall) to respond to urgent alerts within a set time. Sustainable on-call needs:

- A **rotation** with enough people (Google suggests at least eight for one site, or six per site across two sites "follow the sun") so nobody is on call too often.
- A **primary** and a **secondary** (backup) responder, and an **escalation policy**: if the primary does not acknowledge within e.g. 5 minutes, page the secondary, then the team lead.
- A manageable load: Google aims for at most about two incidents per 12-hour shift so each can be handled and followed up properly.
- Actionable alerts only (symptom-based, with runbook links), and a **handoff** at the end of each shift summarising open issues.
- Compensation and time off after heavy nights.

### Runbooks

A **runbook** (or **playbook**) is a document for a specific alert or task: what the alert means, how to confirm impact, step-by-step diagnosis and **mitigation**, how to escalate, and links to dashboards. Good runbooks are short, tested, kept next to the alert definition, and updated after every incident that used them. The best runbook steps eventually become automation.

### Incidents and severity

An **incident** is an unplanned event that degrades or interrupts a service and needs a coordinated response. A **severity** scale sets how big the response is:

| Severity | Meaning | Example | Response |
| --- | --- | --- | --- |
| SEV1 | Critical: major user-facing outage or data loss | Checkout down for all users | Page immediately, all hands, status page, exec updates |
| SEV2 | Major: significant degradation or partial outage | Checkout errors for 10% of users | Page on-call, incident commander assigned |
| SEV3 | Minor: limited impact, workaround exists | One admin report is slow | Business hours ticket |

When in doubt, declare higher: downgrading is cheap, a late escalation is not.

### Roles in an incident

Based on the **Incident Command System** used by emergency services:

- **Incident Commander (IC)**: coordinates; makes decisions; does *not* debug. Keeps the big picture, assigns tasks, decides on escalation.
- **Operations / technical lead**: the hands on keyboard who investigate and apply fixes, coordinated by the IC.
- **Communications lead**: posts regular updates to stakeholders and the status page (e.g. every 30 minutes, even "no news").
- **Scribe**: records the timeline of observations and actions (often the incident channel plus a bot does this).
- **Subject-matter experts** are pulled in as needed.

In a small team one person may hold several roles, but the IC role should be explicit.

### The incident lifecycle

```mermaid
stateDiagram-v2
  [*] --> Detected: alert or user report
  Detected --> Triaged: acknowledged, severity set
  Triaged --> Mitigating: IC assigned, channel opened
  Mitigating --> Mitigating: try rollback, failover, scale
  Mitigating --> Resolved: user impact stopped
  Resolved --> Postmortem: within a few days
  Postmortem --> [*]: action items tracked
```

The key principle: **mitigate first, find root cause later**. Restoring service (roll back the deploy, fail over, disable a feature flag, add capacity) comes before understanding exactly why. Most incidents are caused by **change**, so "what changed recently?" (deploys, config, feature flags, traffic, dependencies) is the first question; see [[deployment-strategies]] for making rollback easy.

### Measuring incident response

| Metric | Meaning |
| --- | --- |
| **MTTD** (mean time to detect) | From the start of impact to someone knowing |
| **MTTA** (mean time to acknowledge) | From page to a human responding |
| **MTTR** (mean time to restore/recover) | From the start of impact to service restored |
| **MTBF** (mean time between failures) | How often incidents happen |

The **DORA** research program uses "failed deployment recovery time" and "change failure rate" as two of its key delivery metrics, alongside deployment frequency and lead time. Averages of small numbers of incidents are noisy, so look at trends and individual cases, not single figures.

### Postmortems

A **postmortem** (also "incident review" or "post-incident review") is written after significant incidents, typically all SEV1 and SEV2. It is **blameless**: it assumes everyone acted reasonably with the information they had, and asks how the system (tools, processes, alerts, defaults) let the failure happen and spread. Blame makes people hide information; without information you cannot fix the system.

A postmortem usually contains: summary, impact (users, duration, error budget consumed), timeline, **contributing factors** (rarely a single "root cause"; complex systems fail through several factors combining), what went well, what went badly, where we got lucky, and **action items** with owners and due dates, tracked like any other work. Techniques such as the **five whys** help dig past the first answer, but avoid stopping at "human error".

```mermaid
flowchart LR
  A["Alert fires"] --> B["On-call acknowledges"]
  B --> C{"User impact?"}
  C -->|no| T["Ticket, normal hours"]
  C -->|yes| D["Declare incident, set severity"]
  D --> E["IC, comms, ops roles"]
  E --> F["Mitigate: rollback or failover"]
  F --> G["Resolved, monitor"]
  G --> H["Blameless postmortem"]
  H --> I["Action items in backlog"]
  I -.->|"better alerts, runbooks, automation"| A
```

### Proactive reliability practices

- **Capacity planning** and load testing before big events.
- **Progressive delivery** (canaries, feature flags) to limit the blast radius of changes.
- **Game days** and **chaos engineering**: deliberately injecting failures (kill a node, add latency) in a controlled way to test resilience and runbooks.
- **Production readiness reviews** before a new service goes live: SLOs defined, dashboards, alerts, runbooks, on-call owner, backups tested.
- **Disaster recovery** drills: actually restore from backups; a backup you never restored is a hope, not a backup.

## Explained simply

Think of a hospital emergency department.

- The **SLO** is the hospital's promise: "95% of patients are seen within 4 hours". It is not "100% within 1 minute", which would need infinite staff.
- **On-call** doctors carry pagers on a rota so nobody works every night, with a senior doctor to escalate to.
- **Runbooks** are the laminated protocols on the wall: "suspected heart attack: do these steps in this order". Under stress, nobody should be inventing the procedure.
- In a major emergency (a big accident), one person becomes **incident commander**: they do not operate, they direct. Another person talks to families and the press (**communications**). Surgeons operate (**operations**). Someone writes down every decision and time (**scribe**).
- They **stabilise the patient first** (mitigate) and investigate exactly what caused the illness later.
- Afterwards there is a **morbidity and mortality review**: not to punish the junior doctor who was on shift, but to ask why the protocol, staffing or equipment let things go wrong, and to change them. That is a **blameless postmortem**.

## Example

Requirements: Python 3.10+, `bash` and `curl`.

### 1. Error budget calculator

```python
# budget.py
def error_budget(slo: float, window_days: int, total_requests: int, failed_requests: int):
    allowed_failures = total_requests * (1 - slo)          # budget in requests
    allowed_minutes = window_days * 24 * 60 * (1 - slo)    # budget as full-outage minutes
    consumed = failed_requests / allowed_failures           # fraction of budget used
    return allowed_failures, allowed_minutes, consumed

for slo in (0.99, 0.999, 0.9999):
    req, minutes, used = error_budget(slo, 30, total_requests=50_000_000, failed_requests=30_000)
    print(f"SLO {slo:.2%}: budget {req:>9,.0f} requests ({minutes:6.1f} min), "
          f"used {used:6.1%}, remaining {max(0, 1 - used):6.1%}")

# Burn rate: how fast we are spending budget relative to an even pace
elapsed_days, slo = 6, 0.999
used_fraction = 30_000 / (50_000_000 * (1 - slo))
burn_rate = used_fraction / (elapsed_days / 30)
print(f"Burn rate after {elapsed_days} days: {burn_rate:.1f}")
```

```bash
python budget.py
```

Expected output:

```text
SLO 99.00%: budget   500,000 requests ( 432.0 min), used   6.0%, remaining  94.0%
SLO 99.90%: budget    50,000 requests (  43.2 min), used  60.0%, remaining  40.0%
SLO 99.99%: budget     5,000 requests (   4.3 min), used 600.0%, remaining   0.0%
Burn rate after 6 days: 3.0
```

The same 30,000 failures are trivial under a 99% SLO, a warning under 99.9% (remaining 40%: "extra review for risky changes" in our policy), and a breach under 99.99%. A burn rate of 3.0 means that at this pace the month's budget runs out in 10 days. Choosing the SLO is a business decision with real consequences.

### 2. A runbook with a triage script

A runbook entry, stored next to the alert that links to it:

```markdown
# Runbook: CheckoutErrorBudgetFastBurn

**Meaning:** checkout 5xx ratio is above 14.4% of budget pace over 1h and 5m.
**Impact:** customers cannot pay. Default severity: SEV2 (SEV1 if > 50% errors).

1. Acknowledge the page. Open the Checkout dashboard (link).
2. Run `./triage.sh` and paste the output in the incident channel.
3. Check recent changes: `kubectl -n shop rollout history deploy/checkout`
   and the #deploys channel for the last 2 hours.
4. If a deploy happened in the last 2 hours: roll back first
   `kubectl -n shop rollout undo deploy/checkout`, then investigate.
5. If the payment provider is failing: enable the `payments-fallback` flag.
6. Not mitigated within 15 min: escalate to the secondary and declare SEV1.
```

The script it refers to checks the user-facing endpoints and their dependencies:

```bash
#!/usr/bin/env bash
# triage.sh: quick health snapshot for an incident channel
set -u
check() {
  local name=$1 url=$2
  # -w prints HTTP code and total time; -m 5 gives up after 5 seconds
  result=$(curl -s -o /dev/null -m 5 -w "%{http_code} %{time_total}" "$url")
  code=${result% *}; secs=${result#* }
  if [[ $code == 2* ]]; then status=OK; else status=FAIL; fi
  printf "%-12s %-4s http=%s time=%ss\n" "$name" "$status" "$code" "$secs"
}
echo "Triage at $(date -u +%Y-%m-%dT%H:%M:%SZ)"
check homepage   https://example.com/
check status-200 https://httpbin.org/status/200
check payments   https://httpbin.org/status/503     # simulates a failing dependency
```

```bash
chmod +x triage.sh && ./triage.sh
```

Expected output (times vary):

```text
Triage at 2026-12-06T10:15:02Z
homepage     OK   http=200 time=0.143s
status-200   OK   http=200 time=0.412s
payments     FAIL http=503 time=0.398s
```

In seconds the responder knows the frontend is up and the payment dependency is the problem, and has a timestamped snapshot for the timeline. Replace the URLs with your own health endpoints.

### 3. From incident timeline to postmortem numbers

A real incident, recorded by the scribe in the incident channel:

```python
# timeline.py
from datetime import datetime

events = [
    ("2026-12-04 14:02", "Deploy checkout v2.31 starts (new payment client)"),
    ("2026-12-04 14:05", "IMPACT STARTS: 5xx errors rise to 38%"),
    ("2026-12-04 14:09", "DETECTED: CheckoutErrorBudgetFastBurn pages on-call"),
    ("2026-12-04 14:11", "ACKED: on-call acknowledges, declares SEV1, becomes IC"),
    ("2026-12-04 14:14", "Comms lead posts status page update"),
    ("2026-12-04 14:19", "Ops lead runs triage.sh: payments client timing out"),
    ("2026-12-04 14:22", "Decision: roll back to v2.30"),
    ("2026-12-04 14:26", "RESTORED: error rate back below 0.1%"),
    ("2026-12-04 15:00", "Incident closed after 30 min monitoring"),
]

t = {e.split(":")[0]: datetime.fromisoformat(ts) for ts, e in events if e.split(":")[0].isupper()}
mins = lambda a, b: int((t[b] - t[a]).total_seconds() // 60)

impact = mins("IMPACT STARTS", "RESTORED")
print(f"Time to detect:      {mins('IMPACT STARTS', 'DETECTED')} min")
print(f"Time to acknowledge: {mins('DETECTED', 'ACKED')} min")
print(f"Time to restore:     {impact} min")

# 38% errors for 21 minutes against a 99.9% / 30-day budget of 43.2 min
budget_used = impact * 0.38 / 43.2
print(f"Error budget used:   {budget_used:.0%}")
```

```bash
python timeline.py
```

Expected output:

```text
Time to detect:      4 min
Time to acknowledge: 2 min
Time to restore:     21 min
Error budget used:   18%
```

These numbers go into the postmortem, which might look like this (abridged):

```markdown
# Postmortem: checkout errors after v2.31 deploy (SEV1, 2026-12-04)

## Summary
For 21 minutes, 38% of checkout requests failed after a deploy that changed
the payment client's connection pool. Rolling back restored service.

## Impact
~4,100 failed checkouts; 18% of the monthly error budget consumed.

## Contributing factors
- New client defaulted to a pool of 2 connections; staging traffic was too low to notice.
- Deploy went to 100% of Pods at once; no canary stage for checkout.
- Detection took 4 min because the fast-burn alert requires 2 min of `for:`.

## What went well
- Runbook rollback step worked first time; IC was declared within 2 minutes.

## Where we got lucky
- Incident happened in business hours with the payments expert online.

## Action items
| Action | Owner | Due |
| --- | --- | --- |
| Add canary stage (5% for 10 min) to checkout pipeline | Priya | 2026-12-18 |
| Load test payment client pool settings in staging | Marco | 2026-12-13 |
| Alert on payment client timeouts (cause-level ticket) | Tapan | 2026-12-11 |
```

Notice there is no "engineer X deployed bad code". The deploy was reviewed and passed tests; the fixes are to the system: canaries, load tests, better signals.

## Pitfalls

- **Aiming for 100% reliability.** It blocks all change and costs a fortune for no visible user benefit. Set SLOs from what users actually need and spend the remaining budget on shipping.
- **Debugging before mitigating.** Engineers love finding the root cause while customers wait. Roll back, fail over or switch off the feature first; investigate once impact has stopped.
- **No clear incident commander.** Five people debugging in parallel, nobody updating stakeholders, conflicting changes. Declare an IC explicitly in the first minutes, even if it is the only responder.
- **Blameful postmortems.** Naming and punishing individuals teaches people to hide mistakes and makes future incidents longer. Focus on system factors and ask "how did the system make this easy to get wrong?"
- **Action items that never get done.** A postmortem without owned, dated, tracked actions is just a story. Review open postmortem actions in planning, and prioritise them using the error budget policy.
- **Stale or untested runbooks.** A runbook with wrong commands is worse than none at 3 a.m. Link runbooks from alerts, test them in game days, and update them after each use.
- **Unsustainable on-call.** Too few people, noisy pages and no follow-up burn people out and they leave. Track pages per shift, fix or delete noisy alerts, and keep rotations large enough.
- **Declaring incidents too late.** Teams hesitate to "make a fuss". Make declaring cheap and normal; a downgraded SEV2 costs minutes, an undeclared SEV1 costs customers.

> **Note:** During an incident, the goal is to stop user impact, not to understand it. Mitigate first, communicate regularly, write things down, and leave root-cause analysis for the blameless postmortem.

## Revision questions

<details>
<summary>Why is 100% the wrong reliability target?</summary>

Each extra nine costs exponentially more, users cannot perceive the difference beyond their own network's reliability, and a 100% target leaves no room for change, so every deploy becomes a risk to avoid. An SLO with an error budget allows deliberate trade-offs between features and stability.

</details>

<details>
<summary>What does the incident commander do, and what should they avoid doing?</summary>

The IC coordinates the response: sets severity, assigns roles and tasks, makes decisions, ensures communication happens and decides when to escalate or close. They should avoid hands-on debugging, because that consumes their attention and leaves no one holding the overall picture.

</details>

<details>
<summary>What is toil, and why does SRE cap it?</summary>

Toil is manual, repetitive, automatable operational work that scales with service size and produces no lasting improvement, such as restarting jobs by hand. Capping it (Google suggests about 50%) guarantees time for engineering work that removes toil; otherwise toil grows with traffic until the team does nothing else.

</details>

<details>
<summary>What would happen if postmortems regularly concluded "root cause: human error, engineer retrained"?</summary>

The underlying system weaknesses (missing guardrails, risky defaults, no canary, poor alerts) remain, so similar incidents recur with different people. Engineers also learn that honesty gets them blamed, so they share less, making future investigations slower and less accurate.

</details>

<details>
<summary>What are MTTD and MTTR, and which practices improve each?</summary>

MTTD is the mean time from impact starting to detection; better symptom-based and burn-rate alerting improves it. MTTR is the mean time to restore service; easy rollbacks, feature flags, good runbooks, clear incident roles and practised responders improve it.

</details>

<details>
<summary>What should an error budget policy say, and who agrees to it?</summary>

It states what happens as the budget is consumed, for example extra review below 50%, only low-risk changes below 25%, and a feature freeze when exhausted. Product and engineering leadership agree to it in advance, so decisions during a bad month follow the rule instead of arguments.

</details>

<details>
<summary>Practical: a 99.95% monthly SLO service had a 12-minute full outage. How much error budget was used?</summary>

The budget is 30 x 24 x 60 x 0.0005 = 21.6 minutes. A 12-minute full outage uses 12 / 21.6, about 56% of the month's budget, which in a typical policy means extra caution for the rest of the month.

</details>

## Related

- [[monitoring-alerting]]
- [[logging-stack]]
- [[deployment-strategies]]
- [[ci-cd-pipelines]]
- [[security-devsecops]]
- [[backend/observability]]
