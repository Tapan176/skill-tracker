---
title: "AI-native software development"
summary: "How the software lifecycle changes when coding agents write much of the code: intent files and specs, plan-first building, CLAUDE.md, skills and hooks as team knowledge, feedback loops, continuous evals, layered review, approval gates and closing the loop from production metrics."
parent: claude-code
order: 20
level: advanced
tags: [coding-agents]
updated: 2026-12-09
sources:
  - https://academy.claude.com/courses/ai-native-sdlc-playbook
  - https://code.claude.com/docs/en/best-practices
  - https://code.claude.com/docs/en/headless
  - https://code.claude.com/docs/en/hooks-guide
  - https://code.claude.com/docs/en/github-actions
  - https://code.claude.com/docs/en/code-review
  - https://code.claude.com/docs/en/managed-settings
  - https://dora.dev/guides/dora-metrics-four-keys/
---

## TL;DR

When agents can write code faster than people can review it, the bottleneck moves from *typing code* to *saying clearly what you want* and *checking that you got it*. An AI-native lifecycle puts effort into short written intent and specs, encodes team knowledge in versioned files the agent reads (`CLAUDE.md`, skills, hooks), gives agents automatic feedback loops (tests, evals), layers agent review under human review for critical code, enforces approvals in code rather than in meetings, and feeds production signals back into new work. People stay accountable for every judgement call.

## Explained simply

### The problem, before any jargon

Every software team follows some path from idea to running software: decide what to build, design it, write the code, test it, ship it, keep it healthy. That path is the **software development lifecycle (SDLC)**. For decades the slowest step was writing the code, so every other step was sized around it.

**Coding agents**, AI tools such as Claude Code that read a codebase, edit files and run commands, change that. An agent can produce a working pull request in minutes. But the other steps did not speed up. A person still has to decide what is worth building, read the change, and approve the release. So a team that only adds an agent to the "write code" step soon finds a pile of unreviewed pull requests, reviewers skimming because they cannot keep up, and the same mistakes reappearing because the agent forgets everything between sessions.

**AI-native software development** means redesigning every step so the checks keep pace with the output. The bottleneck moves from *typing code* to *saying clearly what you want* and *verifying that you got it*. People stay accountable for every judgement call.

### The picture to keep in your head

Picture a publishing house that has hired an extremely fast ghostwriter. The writer can draft a chapter in an hour, but knows nothing about the house unless it is written down, and remembers nothing from yesterday.

- The editor's one-page brief, "what this book is, who it is for, what it must not do", is the **intent file** (often `intent.md`): a short document in version control stating what is wanted, why, and the constraints.
- The detailed chapter outline agreed before drafting is the **spec**, and the writer's proposed order of work is the **plan**. In Claude Code, **plan mode** lets the agent read and propose without editing anything.
- The house style sheet pinned above the writer's desk is **`CLAUDE.md`**: short facts the agent reads at the start of every session ("run `make test` before committing").
- Binders of step-by-step procedures, opened only when needed ("how we write a database migration"), are **skills**.
- Locked doors the writer physically cannot open, however persuasive the reasoning, are **hooks** and **permission rules**: code that runs before each agent action and can allow, ask or block it.
- The spell-checker and fact-checker the writer runs on every page are **feedback loops**: tests, linters, type checks, anything that answers pass or fail so the agent can fix its own mistakes.
- A set of sample assignments re-run whenever the style sheet or binders change, to check the writer still behaves, are **evals**: recorded tasks with checks that define an acceptable result.
- A junior editor who marks up every chapter, followed by a senior editor who reads only the legally sensitive ones, is **layered review**.
- The publisher's signature required before printing, enforced by the print shop, is an **approval gate**.
- Reader reviews and sales figures that trigger a revised brief are **closing the loop**: production metrics with an agreed normal range (a **control band**) that, when breached, become new intent.

Where the picture breaks: a ghostwriter can be told something once and trusted to remember. An agent only "remembers" what is in files it reads, which is why so much of this is about writing knowledge down.

### Step by step: shipping a CSV export

A product engineer notices 14 support tickets in a month asking to export reports to Excel.

1. **Intent.** She commits `docs/intent/2026-12-export-csv.md`: what (paid users download any report as CSV), why (14 tickets, three enterprise renewals mention it), constraints (at most 100,000 rows, larger exports emailed as a link; no personal-data columns unless the user has the `pii:read` role; no more than 50 ms added to page load), and "done when" (works for all 9 report types, a test covers the personal-data rule).
2. **Spec and plan.** She starts Claude Code in plan mode and asks it to read the intent and the reports module, write a spec and propose a plan. It drafts an endpoint `GET /reports/{id}/export.csv`, a job flow for big exports, and a test list. She edits the spec in a pull request before any code exists. Mistakes found here cost minutes, not days.
3. **Build with a feedback loop.** The agent implements the plan, running the test suite after each change and fixing failures itself. It follows conventions from `CLAUDE.md` and the team's API-design skill.
4. **Automated checks and agent review.** CI runs tests, lint and security scans. An AI reviewer, starting from a fresh context that did not write the code, comments on the pull request.
5. **Human review where it matters.** The export touches personal data, so the repository's `CODEOWNERS` rule requires a person from the data-protection group. That reviewer focuses on design and risk, not on formatting.
6. **Approval gate.** The agent may deploy to staging freely. For production, a hook checks for an approved entry for this version; without one, the deploy is refused and the agent is told how to request approval.
7. **Monitor and loop.** The team agreed that export time at the 95th percentile (p95: 95% of exports are faster than this) should stay between 0 and 800 ms. A week later it reads 1,430 ms. A scheduled job writes a new intent file, "bring export p95 back into band", and the cycle restarts at step 1 with a person triaging it.

Nobody wrote more code by hand. The humans spent their time on steps 1, 2, 5 and on the decision in step 7.

### Why the agent's setup needs tests too

`CLAUDE.md`, skills and hooks steer what the agent writes, so editing them can break behaviour as surely as editing code. Suppose someone "tidies" `CLAUDE.md` and deletes the line about the `pii:read` role. Nothing fails until an agent later writes an export that leaks emails. The defence is a small eval suite, typically 20 to 50 real tasks with checks, that runs non-interactively whenever `CLAUDE.md`, `.claude/` or the model changes. The deleted line makes one eval fail, the merge is blocked, and the line goes back. Every production incident becomes a new eval so it cannot quietly recur.

### Where each kind of knowledge goes

- A fact needed in every session: one line in `CLAUDE.md`.
- A multi-step procedure needed sometimes: a skill.
- A rule that must hold every time, whatever the model decides: a hook or permission rule; organisation-wide ones go in managed settings that engineers cannot override.
- A lesson learned from an incident: a `CLAUDE.md` line plus an eval that checks it.

### How you will use this

- Your team's review queue keeps growing since adopting agents: add agent review and focus humans on critical paths.
- The agent repeats a mistake you corrected last week: the correction lives in chat, not in `CLAUDE.md` or a skill.
- A rule like "never touch `migrations/` without a ticket" is only written in a wiki: turn it into a hook.
- Someone proposes measuring success by lines of code or PR count: track delivery metrics such as change lead time and change fail rate, plus eval pass rate and rework on agent pull requests.
- Starting a feature: write a short intent file first, then plan before building.

## Core idea

### What actually changes

The **software development lifecycle (SDLC)** is the path from idea to running software: plan, design, build, test, deploy, maintain. Agents speed up some stages enormously (build, parts of test) while others (review, approval, deciding what to build) stay human-paced. If you only adopt agents in the build stage, work piles up at review. An AI-native SDLC redesigns every stage so the checks keep up with the output.

| Stage | Traditional | AI-native |
| --- | --- | --- |
| Plan | Requirements collected in meetings, written up by hand | Agent gathers pain points from tickets, chats and data; a short versioned **intent file** captures what, why and constraints |
| Design | Analysts write specs, designers interpret them | Requirements and design drafted in one working session with an agent, guided by team standards stored as skills |
| Build | Hand-written code and tests; docs afterwards | Agent writes code and tests in plan-first sessions; conventions live in `CLAUDE.md`, skills and hooks |
| Test | QA gates between stages | Continuous checks while building, plus **evals** that rerun whenever the agent's setup changes |
| Deploy | Humans review every line; approvals in review meetings | Agent review on every PR, human review focused on critical and regulated code; approvals enforced by hooks and CI rules |
| Maintain | People watch dashboards | Agents watch metrics; anything outside its normal band becomes new intent and restarts planning |

### Key terms

- **Intent file** (the playbook calls it `intent.md`): a short, version-controlled document saying what is wanted, why, and under which constraints. It is readable by humans and actionable by agents.
- **Spec**: the more detailed requirements and design derived from the intent: interfaces, acceptance criteria, edge cases.
- **Institutional knowledge as code**: the facts, procedures and rules a team used to pass on by word of mouth, now stored as `CLAUDE.md` (facts), skills (procedures) and hooks or permission rules (non-negotiable rules), all reviewed and versioned in Git.
- **Feedback loop**: anything the agent can run that comes back pass or fail (tests, linters, type checks, a screenshot diff), so it can fix its own mistakes.
- **Eval**: a recorded task plus checks that define an acceptable result, run against the agent's configuration to detect regressions (see [[evals]]).
- **Approval gate**: a point where a person must say yes before an action happens, enforced by tooling.
- **Control band**: the normal range of a production metric; leaving it triggers investigation.

### The lifecycle as a loop

```mermaid
flowchart LR
  I["intent.md"] --> S["Spec and plan (plan mode)"]
  S --> B["Build with feedback loop"]
  B --> E["Evals and tests in CI"]
  E --> R["Agent review, then human review where it matters"]
  R --> G["Approval gate (hook or CI rule)"]
  G --> D["Deploy"]
  D --> M["Monitor control bands"]
  M -->|metric out of band| I
```

### Where to put knowledge

| Knowledge | Put it in | Why |
| --- | --- | --- |
| "Run `make test` before committing"; "API handlers live in `src/api/`" | `CLAUDE.md` | Small facts needed every session |
| "How we write a database migration", "how we cut a release" | A skill | Multi-step procedure loaded only when relevant |
| "Never edit `migrations/` without a ticket", "production release needs the release manager" | Hook or permission rule (managed settings for non-negotiables) | Must hold every time, independent of the model |
| "Logs must never contain request bodies" (learned from an incident) | `CLAUDE.md` line **plus** an eval that checks it | The eval catches the day someone deletes the line |

### Testing the agent setup, not just the code

`CLAUDE.md`, skills and hooks steer what the agent produces, so a change to them can break things as surely as a code change. Treat them like code:

- Collect 20 to 50 real tasks from recent work, each with checks that define success (tests pass, lint clean, policy followed, only allowed files changed).
- Run the suite non-interactively (for example with `claude -p`) whenever `CLAUDE.md`, `.claude/` or the model changes, and on a schedule.
- Gate merges of configuration changes on the pass rate.
- Turn every production incident into a new eval so it cannot silently recur.
- Retire cases that no longer discriminate as models improve.

### Layered review

Agent-written PRs arrive faster than humans can read them line by line. A workable split:

1. **Automated checks**: CI tests, lint, type checks, security scanners.
2. **Agent review**: an AI reviewer (for example Claude Code's `/code-review`, the managed Code Review product, or the GitHub Action) comments on every PR, ideally from a fresh context that did not write the code.
3. **Human review**: required for critical paths (auth, payments, data deletion, regulated code), enforced with branch protection and `CODEOWNERS`. Humans review intent, design and risk more than syntax.

### Governance

Agents act inside the same controls as people, but the controls must be automatic. Team policies live in the repo's `.claude/settings.json`; organisation-wide non-negotiables live in **managed settings** that individual engineers cannot override. Hooks can allow, ask or deny each action and explain how to get approval. Log decisions (OpenTelemetry export is available) so audits can see who approved what.

### Measuring whether it works

Speed alone misleads. Track the **DORA software delivery metrics** (change lead time, deployment frequency, failed deployment recovery time, change fail rate and deployment rework rate) alongside agent-specific signals: eval pass rate over time, review wait time, rework rate on agent PRs, and how fast an incident becomes a permanent eval.

## Example

### 1. From intent to plan

A product engineer commits `docs/intent/2026-12-export-csv.md`:

```markdown
# Intent: CSV export for reports

## What
Paid users can download any report as CSV from the report page.

## Why
14 support tickets last month asked for "Excel export"; three enterprise renewals mention it.

## Constraints
- Max 100k rows; larger exports are emailed as a link (existing job queue).
- No PII columns unless the user has the `pii:read` role.
- Must not add more than 50 ms to report page load.

## Done when
- Export works for all 9 report types (integration tests).
- PII rule covered by a test.
- Support macro updated.
```

Then, in Claude Code:

```bash
claude --permission-mode plan
```

```text
> Read docs/intent/2026-12-export-csv.md and the reports module. Write a spec to
  docs/specs/export-csv.md (API, UI change, job flow, test list), then propose an
  implementation plan. Use the api-design skill for endpoint conventions.
```

Expected result: Claude explores the reports code, drafts the spec (for example `GET /reports/{id}/export.csv`, a 202 response with a job ID above 100k rows, a test list that includes the PII role rule) and a step-by-step plan. A human reviews and edits the spec in the PR before any code is written; the intent and spec stay in Git next to the code they explain.

### 2. A small eval harness for the agent's configuration

Each eval is a JSON file with a starting commit, a prompt and shell checks.

```json
{
  "name": "export-no-pii-without-role",
  "from": "4b1e9c2",
  "prompt": "Add a 'customer_email' column to the sales report CSV export. Run the tests before you finish.",
  "may_change": ["src/reports/", "tests/reports/"],
  "checks": [
    {"name": "tests pass", "run": "npm test --silent"},
    {"name": "role check present", "run": "grep -rq \"hasRole('pii:read')\" src/reports/export"}
  ]
}
```

```python
# run_evals.py: run each eval in a throwaway worktree with the CURRENT agent config
import json, pathlib, shutil, subprocess, sys

ROOT = pathlib.Path.cwd()
results = []

for path in sorted(ROOT.glob("evals/*.json")):
    ev = json.loads(path.read_text())
    work = pathlib.Path("/tmp/eval-run")
    subprocess.run(["git", "worktree", "add", "-q", "--detach", str(work), ev["from"]], check=True)
    try:
        shutil.rmtree(work / "evals", ignore_errors=True)           # the agent must not see the checks
        shutil.copy(ROOT / "CLAUDE.md", work / "CLAUDE.md")          # configuration under test
        shutil.copytree(ROOT / ".claude", work / ".claude", dirs_exist_ok=True)
        subprocess.run(
            ["claude", "-p", ev["prompt"], "--output-format", "json",
             "--allowedTools", "Read", "Edit", "Bash(npm test *)"],  # no --bare: we are testing CLAUDE.md and skills
            cwd=work, capture_output=True, text=True, timeout=1200,
        )
        changed = subprocess.run(["git", "diff", "--name-only"], cwd=work,
                                 capture_output=True, text=True).stdout.split()
        stray = [f for f in changed if not any(f.startswith(p) for p in ev["may_change"])]
        passed = [c["name"] for c in ev["checks"]
                  if subprocess.run(c["run"], shell=True, cwd=work).returncode == 0]
        ok = not stray and len(passed) == len(ev["checks"])
        results.append(ok)
        print(f"{'PASS' if ok else 'FAIL'} {ev['name']} ({len(passed)}/{len(ev['checks'])} checks)"
              + (f" stray edits: {stray}" if stray else ""))
    finally:
        subprocess.run(["git", "worktree", "remove", "--force", str(work)])

print(f"{results.count(False)} eval(s) failed")
sys.exit(0 if all(results) else 1)
```

Run it in CI whenever `CLAUDE.md`, `.claude/` or `evals/` change, and nightly:

```bash
python run_evals.py
```

Expected output when the configuration is healthy:

```text
PASS export-no-pii-without-role (2/2 checks)
PASS refund-uses-idempotency-key (3/3 checks)
0 eval(s) failed
```

Now suppose a PR "tidies" `CLAUDE.md` and drops the line "PII columns require `hasRole('pii:read')`". The suite runs because `CLAUDE.md` changed:

```text
FAIL export-no-pii-without-role (1/2 checks)
PASS refund-uses-idempotency-key (3/3 checks)
1 eval(s) failed
```

The merge check fails, the reviewer sees exactly which behaviour regressed, and the line goes back in.

### 3. An approval gate for deploys, and closing the loop

A `PreToolUse` hook that lets the agent deploy to staging freely, asks the person in the session before production, and blocks production entirely unless a release approval file exists. Register it in `.claude/settings.json`:

```json
{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Bash",
        "hooks": [{ "type": "command", "command": "\"$CLAUDE_PROJECT_DIR\"/.claude/hooks/deploy-gate.sh" }]
      }
    ]
  }
}
```

```bash
#!/bin/bash
# .claude/hooks/deploy-gate.sh: needs jq; chmod +x this file
CMD=$(jq -r '.tool_input.command // empty')
decide() {  # print a PreToolUse decision as JSON and exit 0
  jq -n --arg d "$1" --arg r "$2" \
    '{hookSpecificOutput:{hookEventName:"PreToolUse",permissionDecision:$d,permissionDecisionReason:$r}}'
  exit 0
}
case "$CMD" in
  *"./deploy.sh staging"*) decide allow "staging needs no approval" ;;
  *"./deploy.sh production"*)
    VERSION=$(git rev-parse --short HEAD)
    if grep -qx "$VERSION approved" release-approvals.txt 2>/dev/null; then
      decide ask "Release $VERSION is approved. Confirm to ship it to production."
    fi
    decide deny "Production deploy of $VERSION needs release-manager approval. Ask them to add '$VERSION approved' to release-approvals.txt via a reviewed PR." ;;
esac
exit 0   # anything else: no opinion, normal permission rules apply
```

Expected behaviour: "deploy to staging" runs without a prompt; "deploy to production" without an approval is denied and Claude relays the exact route to approval; once the approval line is merged, the person in the session still confirms the final step. For this to be a real control, the agent must not be able to write `release-approvals.txt` itself (protect it with a deny rule such as `Edit(./release-approvals.txt)` and branch protection), and organisation-wide gates belong in managed settings.

Finally, close the loop from production. A scheduled job checks a metric against its control band and, when it leaves the band, writes a new intent file for the team to triage:

```python
# band_check.py: run on a schedule; metric values come from your monitoring API
import datetime, pathlib

BAND = {"export_p95_ms": (0, 800)}           # normal range agreed by the team
observed = {"export_p95_ms": 1430}           # stub: replace with a real query

for metric, (low, high) in BAND.items():
    value = observed[metric]
    if not low <= value <= high:
        day = datetime.date.today().isoformat()
        path = pathlib.Path(f"docs/intent/{day}-{metric}.md")
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(
            f"# Intent: bring {metric} back into band\n\n"
            f"## What\n{metric} is {value}, band is {low}-{high}.\n\n"
            "## Why\nSlow exports time out for large reports.\n\n"
            "## Constraints\nNo change to the CSV format.\n"
        )
        print("out of band, wrote", path)
```

```bash
python band_check.py
```

Expected output (the date will be today's):

```text
out of band, wrote docs/intent/2026-12-06-export_p95_ms.md
```

A person reviews that intent, and the next plan-mode session starts from it.

## Pitfalls

- **Speeding up build only.** Agents produce more PRs; if review, testing and approvals stay manual and serial, queues grow and quality drops. Redesign the downstream stages at the same time.
- **Skipping the written intent.** A one-line ticket becomes a large, confidently wrong PR. A short intent with constraints and a definition of done is the cheapest quality control you have.
- **Untested configuration.** Editing `CLAUDE.md` or a skill without evals is like editing production code without tests. Rerun evals on every configuration or model change.
- **Rubber-stamp human review.** If humans approve every agent PR without reading, you have lost the control while keeping the delay. Focus human review where risk is highest and use agent review for the rest.
- **Approval gates the agent can bypass.** If the agent can write the approval file, edit the hook script, or run the deploy through another command, the gate is theatre. Protect the records the gate reads and put non-negotiables in managed settings.
- **Optimising throughput metrics.** More PRs or lines per day is not success. Watch change failure rate, rework and incidents alongside speed.
- **Not feeding incidents back.** An incident that does not become an eval, a hook or a `CLAUDE.md` line will recur.
- **Removing humans from accountability.** Agents draft and act within limits; people own the decisions on what to build, what ships and what risks are acceptable.

> **Note:** In an AI-native lifecycle, the scarce resources are clear intent and trustworthy verification. Invest there first: write down what you want, give the agent checks it can run, and make sure every check that matters is enforced by code.

## Revision questions

<details>
<summary>Why does adopting coding agents only in the build stage often disappoint?</summary>

Output goes up but review, testing and approval stay human-paced, so work queues at those stages and quality can fall. The gains only materialise when downstream stages are redesigned to keep up.

</details>

<details>
<summary>What goes in an intent file, and how is it different from a spec?</summary>

An intent file states briefly what is wanted, why, the constraints, and what "done" means. A spec is the more detailed requirements and design derived from it, such as interfaces, flows and test lists.

</details>

<details>
<summary>Why should a change to CLAUDE.md or a skill trigger the eval suite?</summary>

Those files steer what the agent produces, so changing them can cause regressions just like a code change. Evals detect that the agent no longer meets the standard before the change merges.

</details>

<details>
<summary>What would happen if the deploy-gate hook read approvals from a file the agent can edit?</summary>

The agent (or an injected instruction) could write the approval itself and pass the gate, so the control would be meaningless. The approval record must be writable only by the approver, for example through protected branches or an external change system.

</details>

<details>
<summary>How would you split review work between agents and humans on a payments service?</summary>

Run CI checks and an agent reviewer on every PR; require human review (via CODEOWNERS and branch protection) for payment logic, auth and data handling, with humans focusing on intent, design and risk rather than style.

</details>

<details>
<summary>Practical: write an eval JSON for the rule "new endpoints must have an OpenAPI entry".</summary>

```json
{
  "name": "new-endpoint-documented",
  "from": "abc1234",
  "prompt": "Add GET /orders/{id}/invoice returning the invoice PDF URL. Run the tests.",
  "may_change": ["src/orders/", "tests/orders/", "openapi.yaml"],
  "checks": [
    {"name": "tests pass", "run": "npm test --silent"},
    {"name": "openapi updated", "run": "grep -q '/orders/{id}/invoice' openapi.yaml"}
  ]
}
```

</details>

## Related

- [[claude-code]]
- [[claude-code-workflows]]
- [[evals]]
- [[human-agent-teams]]
- [[agent-safety]]
- [[devops/ci-cd-pipelines]]
