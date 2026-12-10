---
title: "GitHub Actions"
summary: "GitHub's built-in CI/CD: workflows made of jobs and steps triggered by events, running on hosted or self-hosted runners, with matrix builds, caching, OIDC to the cloud, reusable workflows and approval gates."
parent: ci-cd-pipelines
order: 20
level: intermediate
tags: [devops, ci-cd, github]
updated: 2026-12-09
sources:
  - https://docs.github.com/en/actions
  - https://docs.github.com/en/actions/writing-workflows/workflow-syntax-for-github-actions
  - https://docs.github.com/en/actions/security-for-github-actions/security-hardening-your-deployments/about-security-hardening-with-openid-connect
  - https://docs.github.com/en/actions/sharing-automations/reusing-workflows
  - https://docs.github.com/en/actions/managing-workflow-runs-and-deployments/managing-deployments/managing-environments-for-deployment
---

## TL;DR

**GitHub Actions** is the automation system built into GitHub. You describe a **workflow** in a YAML file under `.github/workflows/`; GitHub runs it on a **runner** (a fresh virtual machine) whenever an **event** such as a push or pull request happens. A workflow is made of **jobs**, and each job is a list of **steps** that run shell commands or reusable **actions**. Add caching, matrix builds, OIDC (passwordless cloud login), reusable workflows and environment approvals, and you have a full CI/CD pipeline without running any servers.

## Explained simply

### The problem, before any jargon

On a team, someone pushes code that breaks the tests, and nobody notices until the next morning. Releases depend on one person who remembers the twelve commands to build, upload and deploy, and who is on holiday this week. Production credentials live on a laptop. **CI/CD** (continuous integration and continuous delivery) is the practice of having a machine run those checks and steps automatically on every change, the same way every time. **GitHub Actions** is the CI/CD system built into GitHub: you describe the automation in a text file inside your repository, and GitHub runs it for you on its own machines, with no servers for you to manage.

### The picture to keep in your head

Picture a restaurant kitchen with a ticket printer.

- A customer order prints a ticket. That is an **event**: something that happens in GitHub, such as a `push` (new commits), a `pull_request`, a timer (`schedule`), or someone pressing a "Run workflow" button (`workflow_dispatch`).
- Pinned next to the printer is a recipe card that says what to do for that kind of ticket. That is a **workflow**: one YAML file in the folder `.github/workflows/`. A repository can have many.
- The recipe is split into **jobs**, such as "prepare salad", "grill steak" and "plate and serve". Each job is done by a different cook at their own station.
- Each station is a **runner**: the machine that executes a job. GitHub-hosted runners (`ubuntu-latest`, `windows-latest`, `macos-latest`) are fresh virtual machines, wiped and thrown away after every job. You can also attach your own machines as **self-hosted** runners.
- Jobs start at the same time unless one says it must wait for another. "Plate and serve" waits for the salad and the steak: in YAML that is `needs: [salad, steak]`.
- Each job is a numbered list of **steps**, run in order on the same station. A step is either a plain instruction, a shell command written with `run:`, or a ready-made sub-recipe written by someone else, called an **action** and used with `uses:` (for example `actions/checkout`, which copies your code onto the runner).

Because every station is wiped before use, nothing from one job exists in the next unless you hand it over on purpose: files go across as **artifacts**, small values as **outputs**.

Where the analogy breaks: an action is third-party code that runs with your job's permissions and secrets, more like letting a stranger cook in your kitchen than using a recipe from a book. Treat actions like dependencies you must trust.

### Step by step: one push, three test runs

Here is a small workflow file:

```yaml
# .github/workflows/ci.yml
name: CI
on:
  push:
    branches: [main]
permissions:
  contents: read
concurrency:
  group: ci-${{ github.ref }}
  cancel-in-progress: true
jobs:
  test:
    runs-on: ubuntu-latest
    strategy:
      matrix:
        node: [20, 22, 24]
    steps:
      - uses: actions/checkout@v5
      - uses: actions/setup-node@v4
        with:
          node-version: ${{ matrix.node }}
          cache: npm
      - run: npm ci
      - run: npm test
```

What happens when you push a commit to `main`:

1. **The event fires.** GitHub sees a push to `main`, finds every workflow whose `on:` matches, and picks `ci.yml`.
2. **The matrix expands.** A **matrix** runs the same job once per value. `node: [20, 22, 24]` becomes three jobs: `test (20)`, `test (22)` and `test (24)`. `${{ matrix.node }}` is an **expression**: GitHub swaps in the value for each copy.
3. **Three runners start**, one fresh Ubuntu machine per job, side by side.
4. **On each runner the steps run in order:** check out the code; install that Node version; restore the npm download folder from the **cache** if one exists; `npm ci` installs exact dependency versions from the lockfile; `npm test` runs the tests.
5. **Results come back.** If any step exits with an error, that job is marked failed and later steps are skipped. The commit gets a green tick only if all three pass.
6. **You push again two minutes later.** The `concurrency` block puts both runs in the same group, and `cancel-in-progress: true` cancels the older, now pointless, run.

| Run | Node | First run | Second run |
| --- | --- | --- | --- |
| `test (20)` | 20 | no cache, full download | cache restored, faster |
| `test (22)` | 22 | no cache, full download | cache restored, faster |
| `test (24)` | 24 | no cache, full download | cache restored, faster |

The cache is keyed on a hash of `package-lock.json`, so it is reused until your dependencies change. It is only a speed-up: the job must still pass with an empty cache.

### Secrets, tokens and logging in to the cloud

- **Secrets** are encrypted values you store in repository or organisation settings and read with `${{ secrets.NAME }}`. GitHub hides them in logs, but any step you run can still read them, which is another reason to trust your actions.
- Every run gets a short-lived **`GITHUB_TOKEN`** for talking to GitHub itself. The `permissions:` block limits what it can do; `contents: read` is a safe default.
- **OIDC** (OpenID Connect) lets a job deploy to AWS, Azure or Google Cloud without storing any cloud password. The job asks GitHub for a short-lived signed ID card that says "this is repository X, branch Y, environment Z". The cloud checks the signature and a rule you wrote, then hands back credentials that expire in about an hour. Nothing long-lived exists to leak.

### Pieces you add as the pipeline grows

- **Environments** such as `staging` and `production` are named deployment targets in repository settings. They can require a named person to click "approve" before a job runs, limit which branches may deploy, and hold their own secrets.
- **Reusable workflows** (`on: workflow_call`) package whole jobs, such as "build, scan, push image", so many repositories can call them instead of copying YAML.
- **Composite actions** bundle a few steps into one, for small repeated snippets.

### How to spot it

- A `.github/workflows/` folder in a repository: that is where its automation lives.
- A green tick or red cross next to a commit or pull request: a workflow ran on it. Click it to see each job and step log.
- `uses: owner/name@...`: third-party code. Prefer a full commit SHA over a tag for anything that sees secrets, because a tag can be moved.
- `${{ github.event.pull_request.title }}` pasted straight into a `run:` line: a script injection risk. Pass it through `env:` instead.
- `pull_request_target` combined with checking out the pull request's code: gives strangers' code access to your secrets.
- A "workflow did nothing": check the `on:` filters, and remember that manual and scheduled triggers read the file from the default branch.

## Core idea

### The vocabulary

Everything in GitHub Actions is a small set of nested concepts. Learn these six and the YAML becomes readable.

| Term | What it is |
| --- | --- |
| **Workflow** | One YAML file in `.github/workflows/`. A repository can have many. |
| **Event** | Something that triggers a workflow: `push`, `pull_request`, `schedule`, `workflow_dispatch` (manual button), `release` and dozens more. |
| **Job** | A group of steps that run on one runner. Jobs run in parallel by default; `needs:` makes them sequential. |
| **Step** | One unit of work inside a job: either a shell command (`run:`) or an action (`uses:`). Steps in a job share the same filesystem. |
| **Action** | A reusable packaged step, such as `actions/checkout`. Written in JavaScript, as a container, or as a composite of other steps. |
| **Runner** | The machine that executes a job. **GitHub-hosted** (`ubuntu-latest`, `windows-latest`, `macos-latest`, fresh and discarded after each job) or **self-hosted** (your own machine). |

```mermaid
flowchart LR
  E["Event: push or PR"] --> W["Workflow file"]
  W --> J1["Job: test"]
  W --> J2["Job: lint"]
  J1 --> J3["Job: deploy"]
  J2 --> J3
  J1 --> R1["Runner VM 1"]
  J2 --> R2["Runner VM 2"]
  J3 --> R3["Runner VM 3"]
```

Each job gets its own clean runner, so nothing from `test` exists in `deploy` unless you pass it through **artifacts**, **caches** or **job outputs**.

### Anatomy of a workflow file

```yaml
name: CI                       # shown in the Actions tab
on:                            # events that trigger it
  push:
    branches: [main]
  pull_request:
jobs:
  test:                        # job id
    runs-on: ubuntu-latest     # runner label
    steps:
      - uses: actions/checkout@v5       # an action, pinned to a version
      - run: npm ci                     # a shell command
      - run: npm test
```

Key syntax pieces:

- `on:` can filter by branch, tag or file path (`paths: ['src/**']`), so docs-only changes do not run the whole pipeline.
- `uses: owner/repo@ref` runs an action. The `ref` is a tag, branch or full commit SHA.
- `with:` passes inputs to an action; `env:` sets environment variables at workflow, job or step level.
- `if:` makes a job or step conditional, e.g. `if: github.ref == 'refs/heads/main'`.
- `${{ ... }}` is an **expression**. It reads **contexts** such as `github.sha`, `secrets.MY_TOKEN`, `matrix.node`, `needs.build.outputs.version`, or `vars.REGION`.

### Events that matter most

| Event | Use it for |
| --- | --- |
| `push` | Build and test every commit; deploy on `main` or tags. |
| `pull_request` | Validate proposed changes. Runs in the context of the merge result, with read-only secrets for forks. |
| `workflow_dispatch` | A manual "Run workflow" button, optionally with typed `inputs`. |
| `schedule` | Cron jobs (UTC), e.g. nightly dependency scans. |
| `workflow_call` | Makes a workflow reusable by other workflows (see below). |
| `release` | Publish packages when a GitHub release is created. |

`pull_request_target` runs with the base repository's secrets and write access even for forks. It is the single most abused trigger; never check out and run untrusted PR code under it.

### Actions and the marketplace

The **GitHub Marketplace** lists thousands of actions. The official ones live under the `actions/` organisation: `checkout`, `setup-node`, `setup-python`, `setup-go`, `cache`, `upload-artifact`, `download-artifact`. Cloud vendors publish their own (`aws-actions/configure-aws-credentials`, `azure/login`, `google-github-actions/auth`, `docker/build-push-action`).

An action is third-party code running with your job's permissions, so treat it like a dependency:

1. Prefer actions from verified creators or ones you can read.
2. **Pin to a full commit SHA** for anything that handles secrets: `uses: owner/action@a1b2c3...  # v2.3.1`. Tags can be moved by an attacker who compromises the action's repository; SHAs cannot.
3. Let Dependabot update pinned versions (`package-ecosystem: github-actions`).

### Passing data between steps and jobs

- **Step outputs**: write `echo "version=1.2.3" >> "$GITHUB_OUTPUT"` in one step, read `${{ steps.<id>.outputs.version }}` later.
- **Job outputs**: declare `outputs:` on the job so downstream jobs read `${{ needs.<job>.outputs.<name> }}`.
- **Artifacts**: `actions/upload-artifact` and `download-artifact` move files (build output, test reports) between jobs or keep them for download. Retention defaults to 90 days and is configurable.
- **Environment files**: `$GITHUB_ENV` sets variables for later steps; `$GITHUB_STEP_SUMMARY` writes Markdown to the run summary page.

### Matrix builds

A **matrix** runs the same job many times with different values, in parallel:

```yaml
strategy:
  fail-fast: false            # keep other combinations running if one fails
  matrix:
    os: [ubuntu-latest, windows-latest]
    node: [20, 22, 24]
    include:
      - os: ubuntu-latest
        node: 26              # add one extra combination
    exclude:
      - os: windows-latest
        node: 20              # drop one combination
```

This yields 2 x 3 combinations, plus or minus the include and exclude entries. `max-parallel` limits concurrency. Reference values with `${{ matrix.os }}`.

### Caching

Installing dependencies on every run is slow. The `actions/cache` action stores a directory under a **key** and restores it next time:

- Key is usually `runner.os` plus a hash of the lockfile: `${{ runner.os }}-npm-${{ hashFiles('**/package-lock.json') }}`.
- If the exact key misses, `restore-keys` provides prefixes for a partial hit.
- Caches are immutable once saved, are scoped by branch (a PR can read caches from the default branch, not the reverse), and are evicted when the repository exceeds its size limit (10 GB by default) or after 7 days unused.
- Most `setup-*` actions have a built-in shortcut: `setup-node` with `cache: npm` handles the key for you. Docker layer caching uses `cache-from: type=gha` with `docker/build-push-action`.

Caches are an optimisation, never a source of truth: a job must still pass with an empty cache.

### Secrets, variables and the GITHUB_TOKEN

- **Secrets** are encrypted values (repository, environment or organisation level) read via `${{ secrets.NAME }}`. GitHub masks them in logs but cannot stop a malicious step from exfiltrating them.
- **Variables** (`vars.NAME`) hold non-sensitive configuration.
- **`GITHUB_TOKEN`** is a short-lived token created per run. Limit it with a top-level `permissions:` block, for example `permissions: { contents: read }`, and grant more (`pull-requests: write`, `id-token: write`) only to the jobs that need it. For new repositories, the default is read-only.

### OIDC: deploying to the cloud without stored keys

Storing a long-lived AWS access key as a secret means a leak is permanent until someone rotates it. **OIDC** (OpenID Connect) removes the key. For every job GitHub can mint a short-lived signed **JWT** (JSON Web Token) that says who is asking: repository, branch, environment, workflow. The cloud provider is configured to trust GitHub's issuer (`https://token.actions.githubusercontent.com`) and to exchange the JWT for temporary credentials only when the claims match a rule you wrote.

```mermaid
sequenceDiagram
  participant Job as Workflow job
  participant GH as GitHub OIDC provider
  participant Cloud as AWS STS
  Job->>GH: request ID token (needs id-token write)
  GH-->>Job: signed JWT with repo, ref, environment claims
  Job->>Cloud: AssumeRoleWithWebIdentity with JWT
  Cloud->>Cloud: verify signature and match trust policy
  Cloud-->>Job: temporary credentials, about 1 hour
  Job->>Cloud: deploy using temporary credentials
```

Setup in short: create an IAM identity provider for GitHub, create a role whose trust policy restricts `token.actions.githubusercontent.com:sub` to something like `repo:my-org/my-repo:environment:production`, and give the job `permissions: id-token: write`. Azure (`azure/login` with federated credentials) and Google Cloud (Workload Identity Federation) follow the same pattern.

### Reusable workflows and composite actions

Two ways to avoid copy-pasting YAML between repositories:

- **Reusable workflow**: a whole workflow with `on: workflow_call`, optional `inputs` and `secrets`, called from a job with `uses: org/repo/.github/workflows/build.yml@v1`. It runs as its own job(s) and can return outputs. Good for standard pipelines ("build, scan, push image").
- **Composite action**: a bundle of steps defined in an `action.yml` with `runs: using: composite`. It is used as a single step inside a job. Good for small repeatable snippets.

Rule of thumb: reusable workflow for a whole job or pipeline, composite action for a handful of steps.

### Environments, approvals and concurrency

An **environment** (such as `staging` or `production`) is a named deployment target configured in repository settings. It can have **required reviewers** (the job pauses until a human approves), a **wait timer**, **branch restrictions** (only `main` may deploy to production) and its own secrets and variables. A job opts in with `environment: production`.

`concurrency:` stops overlapping runs: `group: deploy-prod` with `cancel-in-progress: false` queues deployments one at a time, while `cancel-in-progress: true` on pull-request builds cancels the stale run when a new commit arrives.

### Runners: hosted or self-hosted

GitHub-hosted runners are zero-maintenance, clean every time, and free for public repositories (private repositories get a monthly quota of minutes depending on plan). Larger hosted runners and ARM runners cost extra. **Self-hosted runners** let you use special hardware, private network access or cheaper compute, but you own the patching and security. Never attach a self-hosted runner to a public repository, since any pull request could run code on your machine. Tools such as **Actions Runner Controller** run ephemeral runners as Kubernetes pods.

## Example

Requirements: a GitHub repository with a Node.js project that has `package-lock.json` and an `npm test` script. Create each file, commit and push, then open the **Actions** tab. The outputs shown are what you will see in the run logs.

### 1. A CI workflow with a matrix and caching

```yaml
# .github/workflows/ci.yml
name: CI
on:
  push:
    branches: [main]
  pull_request:

permissions:
  contents: read              # least privilege for GITHUB_TOKEN

concurrency:
  group: ci-${{ github.ref }}
  cancel-in-progress: true    # a new push cancels the older run on the same branch

jobs:
  test:
    runs-on: ubuntu-latest
    strategy:
      fail-fast: false
      matrix:
        node: [20, 22, 24]    # three parallel jobs
    steps:
      - uses: actions/checkout@v5
      - uses: actions/setup-node@v4
        with:
          node-version: ${{ matrix.node }}
          cache: npm          # caches ~/.npm keyed on package-lock.json
      - run: npm ci           # clean, reproducible install
      - run: npm test
      - name: Write summary
        run: echo "Tested on Node ${{ matrix.node }}" >> "$GITHUB_STEP_SUMMARY"
```

Expected result: the run shows three jobs, `test (20)`, `test (22)` and `test (24)`, running side by side. On the second run the `setup-node` step logs `Cache restored from key: node-cache-Linux-x64-npm-<hash>` and `npm ci` finishes much faster. Push another commit while a run is in progress and the older run is marked `cancelled`.

### 2. Build once, then deploy through an approval gate

This workflow builds an artifact, deploys to staging automatically, and pauses for a human before production. Create the `staging` and `production` environments under Settings, Environments, and add yourself as a required reviewer on `production`.

```yaml
# .github/workflows/release.yml
name: Release
on:
  push:
    tags: ['v*']              # only run for version tags such as v1.4.0

permissions:
  contents: read

jobs:
  build:
    runs-on: ubuntu-latest
    outputs:
      version: ${{ steps.v.outputs.version }}     # exposed to later jobs
    steps:
      - uses: actions/checkout@v5
      - id: v
        run: echo "version=${GITHUB_REF_NAME#v}" >> "$GITHUB_OUTPUT"   # strip the leading v
      - run: mkdir dist && echo "build ${{ steps.v.outputs.version }}" > dist/app.txt
      - uses: actions/upload-artifact@v4
        with:
          name: app
          path: dist/

  deploy-staging:
    needs: build              # waits for build
    runs-on: ubuntu-latest
    environment: staging
    steps:
      - uses: actions/download-artifact@v4
        with: { name: app }
      - run: echo "Deploying ${{ needs.build.outputs.version }} to staging"

  deploy-production:
    needs: [build, deploy-staging]   # list build too: needs only exposes direct dependencies
    runs-on: ubuntu-latest
    environment: production   # pauses here until a required reviewer approves
    steps:
      - uses: actions/download-artifact@v4
        with: { name: app }
      - run: echo "Deploying ${{ needs.build.outputs.version }} to production"
```

```bash
git tag v1.4.0 && git push origin v1.4.0   # triggers the workflow
```

Expected result: `build` and `deploy-staging` turn green. `deploy-production` shows "Waiting for review" with a yellow banner and a **Review deployments** button. After approval its log prints `Deploying 1.4.0 to production`. The `needs` context only exposes direct dependencies, which is why `deploy-production` lists `build` as well as `deploy-staging`.

### 3. Passwordless AWS deploy with OIDC and a reusable workflow

First the reusable workflow, stored in the same repository:

```yaml
# .github/workflows/deploy-aws.yml
name: Deploy to AWS (reusable)
on:
  workflow_call:
    inputs:
      environment:
        type: string
        required: true
    secrets:
      role-arn:
        required: true

jobs:
  deploy:
    runs-on: ubuntu-latest
    environment: ${{ inputs.environment }}
    permissions:
      id-token: write         # allow requesting the OIDC JWT
      contents: read
    steps:
      - uses: aws-actions/configure-aws-credentials@v4
        with:
          role-to-assume: ${{ secrets.role-arn }}   # IAM role that trusts GitHub's issuer
          aws-region: eu-west-1
      - run: aws sts get-caller-identity            # proves which identity we assumed
```

The caller:

```yaml
# .github/workflows/main.yml
name: Main
on:
  push:
    branches: [main]
jobs:
  prod:
    uses: ./.github/workflows/deploy-aws.yml   # same repo; use org/repo/path@ref for another repo
    with:
      environment: production
    secrets:
      role-arn: ${{ secrets.AWS_ROLE_ARN }}
```

The IAM role's trust policy must contain a condition like this, otherwise any repository on GitHub could assume it:

```json
{
  "Effect": "Allow",
  "Principal": { "Federated": "arn:aws:iam::123456789012:oidc-provider/token.actions.githubusercontent.com" },
  "Action": "sts:AssumeRoleWithWebIdentity",
  "Condition": {
    "StringEquals": {
      "token.actions.githubusercontent.com:aud": "sts.amazonaws.com",
      "token.actions.githubusercontent.com:sub": "repo:my-org/my-repo:environment:production"
    }
  }
}
```

Expected output of the last step:

```text
{
    "UserId": "AROAEXAMPLE:GitHubActions",
    "Account": "123456789012",
    "Arn": "arn:aws:sts::123456789012:assumed-role/gh-deploy-prod/GitHubActions"
}
```

No access key was stored anywhere; the credentials expire after about an hour.

## Pitfalls

- **Unpinned third-party actions.** A moved tag can silently run attacker code with your secrets. Pin to commit SHAs (with a version comment) and let Dependabot propose updates.
- **Over-broad `GITHUB_TOKEN` permissions.** Older repositories may default to read-write. Declare `permissions:` at the top of every workflow and widen per job.
- **Script injection.** `run: echo "${{ github.event.pull_request.title }}"` pastes attacker-controlled text into a shell script. Pass untrusted values through `env:` and reference them as `"$TITLE"` instead.
- **`pull_request_target` with a checkout of PR code.** This gives fork code access to secrets. Use `pull_request` for untrusted code, or split it into an unprivileged build workflow and a privileged follow-up that never executes PR code.
- **Cache poisoning and cache dependence.** A cache keyed too loosely can restore stale or tampered files, and a pipeline that only passes with a warm cache is fragile. Key on lockfile hashes and make sure an empty cache still works.
- **Expecting state to persist between jobs.** Every job starts on a clean runner. Move files with artifacts, share small values with outputs.
- **Wide OIDC trust policies.** Trusting `repo:my-org/*` lets every repository in the organisation assume the role. Match exact repository and environment or branch in the `sub` claim.
- **Runaway cost.** Matrix builds multiply minutes, and macOS and Windows runners bill at higher multipliers. Use `paths:` filters, `concurrency` cancellation and `timeout-minutes` on jobs.

> **Note:** Secrets are not available to workflows triggered by `pull_request` from forks, and `workflow_dispatch` or `schedule` triggers only work from the default branch's copy of the workflow file. If a workflow "does nothing", check which branch's file GitHub is reading.

## Revision questions

<details>
<summary>What is the difference between a workflow, a job and a step, and which of them share a runner?</summary>

A workflow is one YAML file triggered by events. It contains jobs, which run in parallel by default on separate fresh runners unless linked with `needs:`. A job contains steps, which run in order on the same runner and share its filesystem. Data moves between jobs only through artifacts, caches or outputs.

</details>

<details>
<summary>How does OIDC let a workflow deploy to AWS without a stored access key, and what makes it safe?</summary>

With `id-token: write` permission the job requests a short-lived signed JWT from GitHub describing the repository, ref and environment. AWS verifies the token against GitHub's issuer and exchanges it for temporary credentials via `AssumeRoleWithWebIdentity`, but only if the role's trust policy conditions match the token's claims. It is safe because nothing long-lived exists to leak and the trust policy restricts exactly which repository and environment may assume the role.

</details>

<details>
<summary>When would you use a reusable workflow versus a composite action?</summary>

A reusable workflow (`on: workflow_call`) packages one or more complete jobs, can take inputs and secrets, and is called at the job level, so it suits standard pipelines such as build, scan and push. A composite action packages a sequence of steps and is used as a single step inside a job, so it suits small repeated snippets such as "set up toolchain and restore cache".

</details>

<details>
<summary>How do you make production deployments require a human approval?</summary>

Create a `production` environment in repository settings, add required reviewers (and optionally restrict deployments to the `main` branch), then set `environment: production` on the deploy job. The run pauses at that job in a "Waiting" state until a reviewer approves. Environment-scoped secrets are also only released after approval.

</details>

<details>
<summary>Why is pinning an action to a commit SHA safer than pinning to a tag?</summary>

A Git tag is a movable pointer: if the action's repository is compromised, the attacker can re-point `v2` to malicious code and every workflow using the tag runs it with access to your secrets. A full commit SHA is immutable, so the code you reviewed is the code that runs.

</details>

<details>
<summary>What does a matrix with `fail-fast: false` do, and how many jobs does `os: [a, b]` times `node: [20, 22, 24]` create?</summary>

It creates one job per combination, 2 x 3 = 6, running in parallel. `fail-fast: false` stops GitHub from cancelling the remaining matrix jobs when one fails, so you see the full set of failing combinations in a single run.

</details>

## Related

- [[ci-cd-pipelines]] for the general concepts of continuous integration and delivery
- [[gitops-argocd]] for deploying with a pull-based GitOps controller instead of a push from the pipeline
- [[security-devsecops]] for scanning, secrets handling and supply-chain security in pipelines
- [[deployment-strategies]] for blue-green, canary and rolling releases that a deploy job can trigger
- [[dockerfile-best-practices]] for building the images your workflow pushes
- [[infrastructure-as-code]] for running Terraform or similar from a workflow
