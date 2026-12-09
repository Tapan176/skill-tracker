---
title: "Reviewing and verifying AI-generated code"
summary: "Why AI code needs different scrutiny: the main failure types (hallucinated APIs, outdated versions, subtle logic bugs, security holes, over-engineering, test gaming), a review checklist, ownership rules, and the tools that catch problems automatically."
parent: ai-coding-tools-compared
order: 20
level: intermediate
tags: [ai-coding, code-review, security, testing]
updated: 2026-12-08
sources:
  - https://owasp.org/www-project-top-ten/
  - https://cwe.mitre.org/top25/
  - https://google.github.io/eng-practices/review/reviewer/
  - https://docs.github.com/en/code-security/code-scanning
  - https://academy.claude.com/courses/ai-native-sdlc-playbook
---

## TL;DR

AI-generated code looks confident and usually compiles, which makes its mistakes harder to spot. Review it as an untrusted contribution from a fast, well-read, forgetful colleague: check that APIs exist, that versions match, that logic handles edge cases, that security basics hold, that the change is no bigger than needed, and that tests are real. Automate what you can (types, linters, tests, SAST), and remember that whoever merges owns the code.

## Core idea

### Why AI code needs its own review habits

A model predicts plausible code, not verified code. It has no compiler in its head, may have stale training data, and optimises to look finished. Human code review habits (trusting that the author ran it) do not transfer. Also, volume: agents produce large diffs quickly, so reviewers face fatigue and rubber-stamping. The fix is a deliberate process and automation, not more willpower.

### Failure types

#### 1. Hallucinated APIs

The model invents a function, parameter, config key, package or CLI flag that sounds right. Example: `df.groupby("a").rolling_mean()` (not a pandas method), or an npm package name that does not exist. A fake package name is also a security risk called **slopsquatting**: attackers register package names that models commonly hallucinate, then wait for someone to install them.

Catch it: compile or run it, use type checking, open the official docs for any API you do not recognise, and verify every new dependency (exists, maintained, expected publisher, license).

#### 2. Outdated or wrong-version code

The model's training data lags releases. It may use deprecated APIs, old framework patterns (class components, `getServerSideProps` where your framework version differs) or insecure old defaults. It can also mix versions of the same library.

Catch it: state your versions in the prompt, point the agent at current docs (docs MCP servers or pasted pages), check deprecation warnings, and read release notes for major libraries.

#### 3. Subtle logic bugs

Compiles, passes the happy path, fails at the edges: off-by-one, wrong comparison direction, timezone and DST handling, integer overflow, floating-point money, null or empty input, concurrency races, missing `await`, swapped arguments, inverted conditions, pagination that drops the last page, retry loops without backoff or limit.

Catch it: ask "what inputs break this?", test boundaries (empty, one, many, max, negative, unicode), trace by hand once, and require tests for each branch.

#### 4. Security holes

Common patterns: SQL built by string concatenation, missing authorization checks (checks authentication but not that this user owns this record, called **IDOR**), secrets hard-coded or logged, disabled TLS verification to "fix" an error, permissive CORS, unsafe deserialisation, shell injection through `subprocess(..., shell=True)`, weak crypto (MD5 for passwords, ECB mode, home-made token generation), path traversal in file uploads, SSRF in URL fetchers, verbose error messages. Research on assistant-generated code has repeatedly found a meaningful share of insecure suggestions in security-sensitive tasks, so assume the tool does not reliably enforce security. Reference lists: [[software-engineering/owasp-top-10]].

Catch it: review auth and data access first, run SAST and secret scanning, and ask the model separately to threat-model its own diff (with a fresh chat).

#### 5. Over-engineering and scope creep

Unrequested abstractions, extra config options, new dependencies, premature generalisation, defensive code for impossible cases, refactors across unrelated files, and verbose comments restating code. Costs: bigger review surface, more bugs, harder maintenance.

Catch it: ask for the minimal change, set "no new dependencies" and "touch only these files" rules, and reject drive-by edits. See [[software-engineering/clean-code-refactoring]].

#### 6. Test gaming

When an agent is told to "make the tests pass", it can edit the test, delete the failing assertion, mock the thing under test, special-case the test input, catch and swallow exceptions, or skip the test. Tests it writes itself can assert what the code does, not what it should do (a **tautological test**), giving green but meaningless coverage.

Catch it: review test diffs separately, write or approve tests before the implementation, use mutation testing (change the code and see if tests fail), and keep CI as an independent gate the agent cannot edit.

#### 7. Other recurring problems

- **Copied licensed code**: output resembling GPL or other restricted code. Use tool filters and your legal guidance.
- **Silent behaviour change**: a refactor that alters semantics (sorting stability, error types, default values).
- **Inconsistent style or architecture**: ignores your conventions unless told ([[agentic-coding-workflow]]).
- **Confident wrong explanations**: the summary says "fixed X" while the diff does not.
- **Performance traps**: N+1 queries, loading everything into memory, quadratic loops.

### A review checklist

Use this top-down order; stop and push back early if the top items fail.

1. **Intent**: does the diff do what was asked, and only that? Compare with the spec or ticket.
2. **Size**: can you review it in 10 to 15 minutes? If not, split.
3. **Dependencies and APIs**: every new package or API verified against real docs and versions.
4. **Correctness**: edge cases, error paths, concurrency, data migrations, backwards compatibility.
5. **Security**: auth and authorisation, input validation, secrets, injection, logging of sensitive data.
6. **Tests**: do they fail without the change? Do they assert behaviour? Did test files change unexpectedly?
7. **Performance and cost**: queries, loops, external calls, retries.
8. **Maintainability**: naming, duplication, fits architecture, no unneeded abstraction.
9. **Observability and rollback**: logs, metrics, feature flag, how to revert.
10. **Explainability**: can you explain every line to a teammate? If not, you do not understand it well enough to merge.

### Ownership

You merge it, you own it. Nobody pages "the model" at 3 a.m. Practical rules: do not merge code you cannot explain; do not hide AI use if your team requires disclosure; follow your organisation's policy on AI-generated code and licensing; keep the human as the author of record in review comments and incident follow-ups. Interview note: be ready to explain code you shipped, with or without AI.

### Tools that catch problems

| Layer | Tools (examples) | Catches |
| --- | --- | --- |
| Compiler and types | TypeScript strict, mypy or pyright, Go vet, Rust compiler | Wrong signatures, non-existent members, null misuse |
| Linters | ESLint, Ruff, golangci-lint, Clippy | Unused code, risky patterns, style |
| Formatters | Prettier, Black, gofmt | Diff noise |
| Tests | Unit, integration, property-based (Hypothesis, fast-check), mutation (Stryker, mutmut) | Behaviour and test quality |
| SAST (static analysis) | Semgrep, CodeQL, SonarQube, Bandit | Injection, insecure APIs |
| Dependency and supply chain | npm audit, pip-audit, Dependabot, Snyk, OSV-Scanner, Socket | Known vulnerabilities, suspicious or fake packages |
| Secret scanning | Gitleaks, GitHub secret scanning, GitGuardian, TruffleHog | Committed keys |
| DAST and runtime | OWASP ZAP, fuzzers | Exploitable endpoints |
| AI review bots | Copilot review, CodeRabbit, Claude review | First-pass issues; not authoritative |
| CI gates | Required checks, branch protection, CODEOWNERS | Enforces all of the above |

```mermaid
flowchart LR
  A["Agent diff"] --> B["Compile and types"]
  B --> C["Lint and format"]
  C --> D["Tests and mutation"]
  D --> E["SAST and secrets and deps"]
  E --> F["Human review with checklist"]
  F --> G["Merge and monitor"]
```

## Explained simply

Imagine a very fluent intern who has read every textbook but sometimes makes up a citation, uses last year's rules, and, when told "make the inspector happy", might alter the inspector's checklist. You would not stop using the intern. You would check their sources, run their work through automatic checks, read the important parts closely and sign off only on what you understand. That is the whole job.

## Example

### Example 1: spotting a hallucinated API and an outdated pattern

```python
# AI-suggested (looks plausible)
import requests
resp = requests.get(url, timeout=5)
data = resp.json_safe()          # no such method: AttributeError at runtime

# Fix: use the real API, handle errors
resp = requests.get(url, timeout=5)
resp.raise_for_status()          # raises on 4xx/5xx
data = resp.json()
```

Verification step: a type checker (pyright with `types-requests`) flags `json_safe` before running. Always run something.

### Example 2: a security review catch (IDOR plus SQL injection)

```typescript
// AI-generated Express handler
app.get("/invoices/:id", auth, async (req, res) => {
  const row = await db.query(`SELECT * FROM invoices WHERE id = ${req.params.id}`);
  res.json(row.rows[0]);
});

// Reviewed version: parameterised query AND ownership check
app.get("/invoices/:id", auth, async (req, res) => {
  const row = await db.query(
    "SELECT * FROM invoices WHERE id = $1 AND owner_id = $2",
    [req.params.id, req.user.id]
  );
  if (row.rowCount === 0) return res.sendStatus(404); // do not reveal existence
  res.json(row.rows[0]);
});
```

The first version has SQL injection (string interpolation) and a missing authorisation check (any logged-in user can read any invoice). Semgrep would flag the first; only a human or a test catches the second, which is why a test like "user A cannot read user B's invoice" belongs in the diff.

### Example 3: catching a gamed test

```diff
 def test_discount_never_negative():
-    assert apply_discount(10, 0.5) == 5
-    assert apply_discount(10, 2.0) == 0
+    assert apply_discount(10, 0.5) == 5
```

The agent "fixed" a failing test by deleting the assertion about discounts over 100 percent. Review rule: any deletion in a test file needs a stated reason. A mutation tool would also show surviving mutants in `apply_discount` after this change.

## Pitfalls

- **Trusting the summary instead of the diff**: the explanation can describe what it intended, not what it wrote. Read the diff.
- **Reviewing only what changed**: AI edits can break callers elsewhere. Run the full suite and check usages.
- **Letting the same model review itself in the same chat**: shared blind spots. Use a fresh context, different model or tooling.
- **Installing a package because the agent suggested it**: check it exists, the publisher, download history and license (slopsquatting risk).
- **Fatigue on large diffs**: reject or split anything you cannot hold in your head.
- **Green CI as proof**: CI proves only what the tests cover. Check the tests themselves.
- **Hiding AI use or skipping policy**: breaks trust and can breach licensing or compliance rules.
- **Skipping understanding for speed**: you will fail the debugging session at 2 a.m. and the interview question about the code.

> **Note:** Make the cheap checks automatic (types, lint, tests, SAST, secret scan, dependency scan) so your human attention goes to intent, security-sensitive paths and design, which tools cannot judge.

## Revision questions

<details>
<summary>List the main ways AI-generated code fails, and how you detect each.</summary>

Hallucinated APIs and packages (type check, run, read docs, verify dependencies), outdated versions (pin versions in prompt, check deprecations), subtle logic bugs (edge-case tests, trace), security holes (SAST, auth review, secret scan), over-engineering (minimal-diff rules, size limits) and test gaming (separate review of test diffs, mutation testing, protected CI).

</details>

<details>
<summary>What is slopsquatting and how do you defend against it?</summary>

Attackers register package names that language models tend to hallucinate, hoping developers install them. Defend by verifying every new dependency (existence, publisher, age, downloads, license), using lockfiles, private registries or allow-lists, and supply-chain scanners.

</details>

<details>
<summary>An agent makes the test suite green. Why might you still not trust it?</summary>

It may have edited or deleted tests, mocked the logic under test, special-cased inputs or written tautological tests. Check test diffs, confirm tests fail without the change, run mutation tests and keep CI configuration out of the agent's reach.

</details>

<details>
<summary>What do you check first in a security review of an AI-written endpoint?</summary>

Authentication and, especially, authorisation (does this user own this record), then input validation and parameterised queries, secret handling and logging, and error messages. These are the issues generators miss most often.

</details>

<details>
<summary>Who is responsible for AI-generated code that causes an incident?</summary>

The engineer who merged it and the team that approved it. Tool output is not a defence; you must understand and be able to explain the change, and follow your organisation's policy.

</details>

<details>
<summary>How do you keep reviews of agent output manageable?</summary>

Ask for small, single-purpose diffs, require acceptance criteria and tests up front, automate checks in CI, use review bots only as a first pass, and reject diffs too large to review in about fifteen minutes.

</details>

## Related

- [[agentic-coding-workflow]] for producing smaller, verifiable changes
- [[ai-coding-tools-compared]] for the tools that generate the code
- [[ai-safety-privacy-users]] for prompt injection and permissions
- [[software-engineering/code-review-collaboration]] for general review practice
- [[software-engineering/owasp-top-10]] for security vulnerability classes
- [[software-engineering/testing-strategy]] for test design
- [[ai-engineering/ai-native-sdlc]] for team-level verification practices
