---
title: "CI/CD pipelines"
summary: "Continuous integration, delivery and deployment explained: pipeline stages (build, test, package, deploy), artifacts, environments and secrets, and a complete GitHub Actions setup that tests, builds a Docker image and deploys with approvals."
parent: null
order: 50
level: intermediate
tags: [ci-cd]
updated: 2026-12-06
sources:
  - https://docs.github.com/en/actions/get-started/understand-github-actions
  - https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax
  - https://docs.github.com/en/actions/how-tos/write-workflows/choose-what-workflows-do/use-secrets
  - https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments
  - https://docs.github.com/en/actions/concepts/security/openid-connect
  - https://docs.docker.com/build/ci/github-actions/
  - https://github.com/actions/checkout
  - https://github.com/actions/setup-node
  - https://martinfowler.com/articles/continuousIntegration.html
  - https://dora.dev/guides/dora-metrics-four-keys/
---

## TL;DR

**Continuous integration** (CI) means every change pushed to the repository is automatically built and tested, so problems surface within minutes instead of at release time. **Continuous delivery** (CD) extends that: every change that passes is packaged into a deployable **artifact** and can be released with one click; **continuous deployment** releases it automatically. A **pipeline** is the automated sequence of stages (build, test, package, deploy) that does this, defined as code in the repo, for example as a **GitHub Actions** workflow YAML file.

## Core idea

### The problem CI/CD solves

Without automation, developers merge large batches of changes, someone builds the release on their laptop, a tester checks it days later, and deployment is a stressful manual checklist. Bugs are found late, nobody knows which change caused them, and releases become rare and risky. CI/CD flips this: small changes, verified automatically, released often. Smaller changes are easier to review, test and roll back.

### CI, continuous delivery and continuous deployment

| Practice | What is automated | Who decides to release |
| --- | --- | --- |
| **Continuous integration** | Build and test on every push and pull request | (no release) |
| **Continuous delivery** | CI plus packaging and deploying to test/staging; production deploy is ready | A human clicks "deploy" or approves |
| **Continuous deployment** | Everything, including production | The pipeline, when all checks pass |

CI is a team habit as much as a tool: integrate into `main` at least daily, keep the build green, and fix a broken build immediately (see [[git-workflows]]).

### Pipeline anatomy

A typical pipeline has these **stages**:

1. **Source / trigger**: a push, a pull request, a tag, a schedule or a manual run starts the pipeline.
2. **Build**: install dependencies, compile or bundle.
3. **Static checks**: linting, formatting, type checks, security scans of code and dependencies.
4. **Test**: unit tests first (fast), then integration tests (with real databases, often via containers).
5. **Package**: produce an **artifact**, an immutable versioned output such as a Docker image, a JAR or a zip, and push it to a **registry** or artifact store.
6. **Deploy**: release the artifact to an **environment** (dev, staging, production), often with an approval gate and a smoke test afterwards.

The golden rule: **build once, deploy many**. The exact artifact tested in staging is the one promoted to production, identified by an immutable version (for example the Git SHA as the image tag). Rebuilding for each environment risks shipping something you never tested.

```mermaid
flowchart LR
  P["Push or PR"] --> B[Build]
  B --> L["Lint + type check"]
  B --> U[Unit tests]
  L --> I[Integration tests]
  U --> I
  I --> K["Package: image tagged with SHA"]
  K --> R[("Registry")]
  R --> S["Deploy to staging"]
  S --> ST["Smoke tests"]
  ST --> A{"Approval"}
  A -->|approved| PR["Deploy to production"]
  A -->|rejected| X["Stop"]
```

### Fast feedback

A pipeline that takes 40 minutes gets ignored. Keep the PR feedback loop under about 10 minutes by:

- **Failing fast**: run quick checks (lint, unit tests) before slow ones.
- **Running jobs in parallel** and splitting tests across machines.
- **Caching** dependencies and Docker layers between runs.
- Running only what is affected (path filters, monorepo tooling).

### GitHub Actions vocabulary

**GitHub Actions** is GitHub's built-in CI/CD service. Other popular systems (GitLab CI/CD, Jenkins, CircleCI, Azure Pipelines, Buildkite) use the same ideas with different syntax.

| Term | Meaning |
| --- | --- |
| **Workflow** | A YAML file in `.github/workflows/` describing an automated process |
| **Event** (trigger) | What starts it: `push`, `pull_request`, `workflow_dispatch` (manual), `schedule`, `release`... |
| **Job** | A set of steps that runs on one **runner**; jobs run in parallel unless linked with `needs` |
| **Step** | A single shell command (`run:`) or a reusable **action** (`uses:`) |
| **Action** | A packaged, reusable step such as `actions/checkout`, referenced as `owner/repo@version` |
| **Runner** | The machine executing a job: GitHub-hosted (`ubuntu-latest`) or self-hosted |
| **Matrix** | Run the same job across combinations, such as several Node versions |
| **Secret** | Encrypted value (API token) injected at runtime and masked in logs |
| **Environment** | A deployment target (`staging`, `production`) with its own secrets and protection rules like required reviewers |
| **Artifact** | Files saved from a run for later jobs or download |

```mermaid
classDiagram
  class Workflow {
    +triggers
    +permissions
    +concurrency
  }
  class Job {
    +runner
    +needs
    +environment
  }
  class Step {
    +uses
    +run
  }
  Workflow "1" *-- "many" Job
  Job "1" *-- "many" Step
```

Each job starts on a fresh virtual machine, so files do not carry over between jobs unless you pass them as artifacts, push them to a registry, or use a cache.

### Secrets and pipeline security

A pipeline holds the keys to production, so it is a prime target.

- Store credentials as **secrets**, never in the YAML. Prefer **OIDC** (OpenID Connect): the cloud provider trusts short-lived tokens that GitHub issues per run, so no long-lived cloud keys are stored at all.
- Set `permissions:` on the workflow to the minimum needed; the automatic `GITHUB_TOKEN` should not have write access everywhere.
- Pin third-party actions to a full commit SHA (or at least a major version tag from a trusted publisher); a compromised tag can run code with your secrets.
- Be careful with `pull_request_target` and workflows triggered by forks; never run untrusted PR code with secrets available.
- Protect `main` with required status checks so nothing merges with a red pipeline.

### Measuring success

The **DORA metrics** are the standard measures of delivery performance: **deployment frequency**, **lead time for changes** (commit to production), **change failure rate** and **time to restore service**. Good CI/CD improves all four at once; speed and stability are not a trade-off.

## Explained simply

Picture a bakery that used to bake one giant batch per week. If the bread came out wrong, nobody knew which of the 50 recipe changes caused it, and the whole batch went in the bin.

CI is a robot taster: every time a baker changes the recipe even slightly, the robot bakes a small test loaf and tastes it within minutes. A bad change is caught immediately, and everyone knows exactly whose change it was.

Continuous delivery is the robot also wrapping each good loaf, labelling it with a batch number, and putting it on the shelf by the shop door, ready to sell. Continuous deployment is the robot putting it straight into the shop window. "Build once, deploy many" means the loaf you tasted is the exact loaf you sell, not a second one baked later.

## Example

The examples use a small Node.js API with `npm test` and `npm run lint` scripts. Workflow files go in `.github/workflows/`. Action versions are current as of late 2026; check each action's README for the latest major.

### 1. A minimal CI workflow

```yaml
# .github/workflows/ci.yml
name: CI

on:
  push:
    branches: [main]
  pull_request:                       # every PR targeting any branch

permissions:
  contents: read                      # least privilege for the GITHUB_TOKEN

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7     # clone the repo into the runner
      - uses: actions/setup-node@v7
        with:
          node-version: 24
          cache: npm                  # cache ~/.npm keyed by package-lock.json
      - run: npm ci                   # clean, lockfile-exact install
      - run: npm run lint
      - run: npm test
```

Push it, open a pull request, and the check appears on the PR. Expected log excerpt for the test step:

```text
Run npm test
> api@1.0.0 test
> node --test

✔ GET /health returns 200 (12.4ms)
✔ POST /orders validates input (3.1ms)
ℹ tests 2
ℹ pass 2
ℹ fail 0
```

If any step exits non-zero, the job fails, the PR shows a red cross, and branch protection blocks the merge.

### 2. Typical CI: matrix, a real database and concurrency

```yaml
# .github/workflows/ci.yml
name: CI
on:
  pull_request:
  push:
    branches: [main]

permissions:
  contents: read

concurrency:                                   # cancel older runs for the same branch
  group: ci-${{ github.ref }}
  cancel-in-progress: true

jobs:
  lint:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with: { node-version: 24, cache: npm }
      - run: npm ci && npm run lint

  test:
    needs: lint                                # fail fast: skip tests if lint fails
    runs-on: ubuntu-latest
    strategy:
      matrix:
        node: [22, 24]                         # two supported LTS release lines
    services:                                  # sidecar containers for this job
      postgres:
        image: postgres:17
        env:
          POSTGRES_PASSWORD: test
        ports: ["5432:5432"]
        options: >-
          --health-cmd "pg_isready -U postgres"
          --health-interval 5s --health-retries 10
    env:
      DATABASE_URL: postgresql://postgres:test@localhost:5432/postgres
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with: { node-version: "${{ matrix.node }}", cache: npm }
      - run: npm ci
      - run: npm run migrate
      - run: npm test -- --test-reporter=spec
```

Expected result in the PR checks panel:

```text
✓ CI / lint (pull_request)                  18s
✓ CI / test (22) (pull_request)             51s
✓ CI / test (24) (pull_request)             49s
```

The two matrix jobs run in parallel. `concurrency` cancels a still-running pipeline when you push again to the same branch, saving runner minutes. Service containers are reachable on `localhost` here because the job runs directly on the VM with mapped ports.

### 3. Real-world CD: build once, deploy to staging, approve, deploy to production

```yaml
# .github/workflows/deliver.yml
name: Deliver
on:
  push:
    branches: [main]

permissions:
  contents: read

concurrency:
  group: deliver-main
  cancel-in-progress: false                  # never cancel a deploy half-way

env:
  IMAGE: ghcr.io/${{ github.repository }}

jobs:
  build:
    runs-on: ubuntu-latest
    permissions:
      contents: read
      packages: write                        # allow pushing to GitHub Container Registry
    outputs:
      tag: ${{ steps.vars.outputs.tag }}
    steps:
      - uses: actions/checkout@v7
      - id: vars
        run: echo "tag=sha-${GITHUB_SHA::7}" >> "$GITHUB_OUTPUT"   # immutable tag from the commit
      - uses: docker/setup-buildx-action@v4
      - uses: docker/login-action@v4
        with:
          registry: ghcr.io
          username: ${{ github.actor }}
          password: ${{ secrets.GITHUB_TOKEN }}
      - uses: docker/build-push-action@v7
        with:
          push: true
          tags: ${{ env.IMAGE }}:${{ steps.vars.outputs.tag }}
          cache-from: type=gha                 # reuse Docker layers from earlier runs
          cache-to: type=gha,mode=max

  deploy-staging:
    needs: build
    runs-on: ubuntu-latest
    environment: staging                     # staging-scoped secrets
    steps:
      - name: Deploy
        run: |
          curl -fsS -X POST "${{ secrets.DEPLOY_HOOK_URL }}" \
            -H "Content-Type: application/json" \
            -d '{"image":"${{ env.IMAGE }}:${{ needs.build.outputs.tag }}"}'
      - name: Smoke test
        run: |
          for i in $(seq 1 10); do                       # wait up to ~50s for the new version
            curl -fsS https://staging.example.com/health && exit 0
            sleep 5
          done
          exit 1

  deploy-production:
    needs: [build, deploy-staging]
    runs-on: ubuntu-latest
    environment:
      name: production                       # configured with required reviewers in repo settings
      url: https://example.com
    steps:
      - name: Deploy same image
        run: |
          curl -fsS -X POST "${{ secrets.DEPLOY_HOOK_URL }}" \
            -H "Content-Type: application/json" \
            -d '{"image":"${{ env.IMAGE }}:${{ needs.build.outputs.tag }}"}'
```

Expected run summary after a merge to `main`:

```text
Deliver #142  main  a1b2c3d
✓ build               1m 12s   pushed ghcr.io/acme/shop-api:sha-a1b2c3d
✓ deploy-staging      34s      smoke test: {"status":"ok"}
⏸ deploy-production   Waiting for review: production requires approval
```

After a reviewer approves in the GitHub UI, `deploy-production` runs with the **same image tag** that was tested in staging. The `DEPLOY_HOOK_URL` stands in for whatever your platform uses (a PaaS deploy hook, `kubectl set image`, Helm, or a cloud CLI with OIDC credentials); how the new version replaces the old one safely is covered in [[deployment-strategies]].

## Pitfalls

- **Slow pipelines.** When CI takes 30+ minutes, people batch changes and bypass it. Parallelise, cache, fail fast, and treat pipeline speed as a product metric.
- **Flaky tests.** Tests that randomly fail teach everyone to click "re-run" and ignore red builds. Track flaky tests, quarantine them, and fix their root cause (timing, shared state, network calls).
- **Rebuilding per environment.** Building separate images for staging and production means production runs untested bits. Build once, tag immutably (Git SHA), promote the same artifact.
- **Secrets in code or logs.** Hard-coded tokens leak through Git history and fork PRs; `echo $TOKEN` defeats masking if transformed. Use secrets or OIDC, least-privilege `permissions`, and never print credentials.
- **Unpinned third-party actions.** `uses: someone/action@main` runs whatever that branch contains today, with your secrets. Pin to a commit SHA or trusted version tag, and let Dependabot update them.
- **"Works on the runner" drift.** Pipelines that depend on tools preinstalled on `ubuntu-latest` break when the image updates. Pin tool versions with setup actions or run steps inside a known container image.
- **No post-deploy verification.** A green pipeline that deployed a broken app is still an outage. Add smoke tests and health checks after each deploy and automate rollback where possible.

> **Note:** Build once, deploy many. The artifact that passed your tests, identified by an immutable tag, is exactly the one that goes to production; everything else in CI/CD supports that guarantee.

## Revision questions

<details>
<summary>What is the difference between continuous delivery and continuous deployment?</summary>

Both automatically build, test and package every change and keep it ready to release. In continuous delivery a human approves the production release; in continuous deployment every change that passes all checks goes to production automatically.

</details>

<details>
<summary>Why should you tag images with the Git SHA instead of `latest` in a pipeline?</summary>

A SHA tag is unique and immutable, so you know exactly which code is running, can promote the same image between environments, and can roll back to a previous tag. `latest` moves on every build, making deploys ambiguous and rollbacks unreliable.

</details>

<details>
<summary>In GitHub Actions, why can't a later job read a file created by an earlier job by default?</summary>

Every job runs on a fresh runner VM with its own filesystem. To share data you must upload and download it as an artifact, push it to a registry, use a cache, or pass small values through job `outputs`.

</details>

<details>
<summary>What would happen if a workflow triggered by `pull_request_target` checked out and ran code from a fork's PR?</summary>

`pull_request_target` runs in the context of the base repository with access to its secrets and a write-capable token, so malicious code in the fork could steal secrets or push to the repo. Recent versions of `actions/checkout` refuse this by default; only run untrusted code under `pull_request`, which has no secrets.

</details>

<details>
<summary>Name the four DORA metrics and what good CI/CD does to them.</summary>

Deployment frequency, lead time for changes, change failure rate and time to restore service. Small, automatically tested changes raise deployment frequency and cut lead time, while also lowering failure rate and speeding up recovery.

</details>

<details>
<summary>Practical: add a manual "run this workflow" button and a nightly run at 02:00 UTC to an existing workflow.</summary>

```yaml
on:
  workflow_dispatch:          # adds "Run workflow" in the Actions tab
  schedule:
    - cron: "0 2 * * *"       # minute hour day month weekday, in UTC
  push:
    branches: [main]
```

</details>

## Related

- [[deployment-strategies]]
- [[git-workflows]]
- [[dockerfile-best-practices]]
- [[infrastructure-as-code]]
- [[security-devsecops]]
- [[kubernetes-basics]]
