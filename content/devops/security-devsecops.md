---
title: "DevSecOps"
summary: "Build security into every step of delivery instead of bolting it on at the end: secrets management, code and dependency scanning, container image scanning, least privilege, and software supply-chain security with SBOMs and signatures."
parent: null
order: 100
level: advanced
tags: [security]
updated: 2026-12-09
sources:
  - https://owasp.org/www-project-devsecops-guideline/
  - https://owasp.org/www-project-top-ten/
  - https://slsa.dev/spec/v1.0/
  - https://docs.sigstore.dev/
  - https://trivy.dev/latest/docs/
  - https://github.com/gitleaks/gitleaks
  - https://github.com/anchore/syft
  - https://kubernetes.io/docs/concepts/security/pod-security-standards/
  - https://kubernetes.io/docs/concepts/configuration/secret/
  - https://docs.github.com/en/actions/security-for-github-actions/security-guides/security-hardening-for-github-actions
  - https://docs.github.com/en/actions/security-for-github-actions/security-hardening-your-deployments/about-security-hardening-with-openid-connect
  - https://csrc.nist.gov/projects/ssdf
---

## TL;DR

**DevSecOps** means security is everyone's job and is automated into the delivery pipeline, not a final gate run by a separate team. In practice: keep **secrets** out of code and in a secrets manager, scan code (**SAST**), dependencies (**SCA**) and container images on every pull request, give every person and workload **least privilege**, and protect the **software supply chain** by pinning dependencies, producing an **SBOM**, and **signing** what you build so you can verify it before it runs.

## Explained simply

### The problem, before any jargon

Picture a team that writes code for six months, then hands it to a separate security team two weeks before launch. The security team finds a password typed straight into the code, a library with a famous hole in it, and a server that runs with full administrator rights. Fixing all of that now means rewriting parts nobody remembers, so the launch slips or, more often, the problems are "accepted" and shipped anyway.

Modern software also contains far more code you did not write than code you did: hundreds of open-source libraries, a base operating-system image, build tools and CI plugins. An attacker does not need to break your code if they can poison one of those ingredients.

**DevSecOps** is the answer to both problems: security checks run automatically at every step of delivery, owned by the same people who write and ship the code, instead of one late gate. Moving checks earlier in the timeline is called **shifting left**, because on a left-to-right timeline of "write, review, build, deploy", the checks move toward the start.

### The picture to keep in your head

Think of a factory that makes boxed food.

- The **keys to the building** are **secrets**: passwords, API keys, tokens. You never tape them to the front door (commit them to Git). You keep them in a locked key safe, a **secrets manager**, and hand out visitor passes that expire after an hour, **short-lived credentials**.
- **Inspectors** stand at each stage. One reads the recipe for dangerous steps: **SAST** (static application security testing) reads your source code without running it. One checks every delivered ingredient against a list of recalled batches: **SCA** (software composition analysis) checks your library versions against public lists of known holes. Each known hole has an ID called a **CVE**, like `CVE-2023-30861`. Another inspector checks the sealed box itself: **image scanning** looks inside the container image you ship.
- Every employee's badge opens only the doors they need. The night cleaner can enter corridors, not the safe. This is **least privilege**, and the damage one stolen badge can do is the **blast radius**.
- Every box carries an **ingredients list**, the **SBOM** (software bill of materials), and a **tamper-evident seal**, a cryptographic **signature**. The shop (your cluster) refuses boxes with a broken seal or from an unknown factory.

The analogy breaks in one place: a real recall is rare, but new CVEs are published every day against software that was clean yesterday. Your inspection cannot be a one-time event.

### Step by step: one pull request through the pipeline

A developer adds a payment feature and opens a pull request. Here is what a DevSecOps pipeline does with it.

1. **Secret scan.** The developer pasted `PAYMENT_API_KEY = "Zk8q..."` into `config.py` while testing. The secret scanner **gitleaks** spots a long random-looking string, reports rule `generic-api-key`, and exits with code `1`. In CI, any non-zero exit code fails the job, so the pull request is blocked.
2. **The fix for the secret.** The developer changes the code to read `os.environ["PAYMENT_API_KEY"]`. Because the key was already pushed, it sits in Git history forever, so they also **rotate** it: revoke the old key at the payment provider and create a new one. Deleting the commit alone is not enough.
3. **Dependency and image scan.** CI builds the container image and runs **Trivy** with "fail only on fixable HIGH or CRITICAL". It finds 9 problems (8 high, 1 critical), including `flask 2.0.0` with `CVE-2023-30861`, fixed in versions 2.3.2 and 2.2.5. The job fails again.
4. **Config scan.** Trivy also reads the Dockerfile and reports that there is no `USER` line, so the app runs as **root** (the all-powerful Linux user). That is a least-privilege failure.
5. **Fixes.** The developer moves to a newer base image (`python:3.13-slim`), upgrades Flask, adds `USER 10001`, and pushes. All scans pass.
6. **Build outputs.** CI pushes the image to the registry by its **digest** (a hash of its exact bytes, `@sha256:...`), generates an SBOM listing every package inside (183 packages in the example further down), and signs the digest with **cosign**.
7. **Deploy.** When Kubernetes is asked to run the image, an **admission controller** (a gatekeeper that inspects every new workload) checks the signature. Signed by our CI: allowed. Unsigned or signed by someone else: rejected.

| Stage | Check | Result before fix | Result after fix |
| --- | --- | --- | --- |
| PR | gitleaks | 1 leak, exit 1 | 0 leaks |
| Build | Trivy image | 9 high/critical, exit 1 | pass |
| Build | Trivy config | runs as root | non-root user |
| Deploy | signature check | n/a | verified |

Total delay for the developer: a few minutes of feedback while the code was fresh, instead of a launch-blocking surprise months later.

### Why pin and sign instead of trusting names

A **tag** such as `nginx:latest` or `actions/checkout@v4` is a label that can be moved to different content tomorrow. If an attacker takes over a package or a CI action and moves its tag, everyone who trusts the tag runs the attacker's code. That happened in March 2025 with the `tj-actions/changed-files` GitHub Action. **Pinning** means referring to the exact content by its hash (an image digest or a full commit SHA), so moving a tag changes nothing for you. Signing the digest then proves who built those exact bytes.

### Why short-lived credentials matter

Assume something will leak eventually. A static key stored in CI works until someone notices, which may be months. With **OIDC federation**, the CI platform hands each job a signed identity card ("this is repo X, branch main"), and the cloud exchanges it for credentials that expire quickly (one hour by default on AWS). Nothing permanent is stored, so there is nothing permanent to steal.

### How to spot it

- A Git repo with no secret scanning in pre-commit or CI, or keys found in `config` files: secrets management is missing.
- CI that builds an image but never runs Trivy, Grype or Docker Scout on it: you ship whatever CVEs the base image carries.
- Dockerfiles with no `USER` line, Pods without `runAsNonRoot`, CI tokens with write access to everything: least privilege is missing.
- `FROM node:22` or `uses: some/action@v3` with no digest or SHA: you trust a movable label.
- Nobody can answer "are we running the vulnerable library from today's news?" in minutes: you have no SBOMs.
- A scanner that fails every build on hundreds of low, unfixable findings: teams will start ignoring it. Gate on fixable high and critical issues instead.

## Core idea

### Why "shift left"

In the old model, developers built for months and a security team tested just before release. Problems found that late are expensive to fix and often get waived. **Shifting left** means moving security checks earlier (to the left of the delivery timeline): in the editor, in pre-commit hooks, and in every pull request. Fast, automated, low-noise checks give feedback while the code is still fresh in the author's mind. Security people become enablers who build paved roads (secure defaults, templates, tooling) rather than gatekeepers.

### The threat model in one picture

```mermaid
flowchart LR
  DEV["Developer laptop"] --> SCM["Git repo"]
  SCM --> CI["CI pipeline"]
  DEP["Open-source dependencies"] --> CI
  CI --> REG["Image registry"]
  REG --> K8S["Cluster or cloud runtime"]
  T1["Leaked secret"] -.-> SCM
  T2["Malicious or vulnerable package"] -.-> DEP
  T3["Compromised CI step"] -.-> CI
  T4["Tampered image"] -.-> REG
  T5["Over-privileged workload"] -.-> K8S
```

Each arrow is a place an attacker can get in. DevSecOps adds a control at each one.

### Pillar 1: secrets management

A **secret** is any credential: passwords, API keys, tokens, private keys, database connection strings. Rules:

- **Never commit secrets to Git.** Git history is forever, and public repos are scanned by bots within minutes. If one leaks, **rotate** (replace) it immediately; deleting the commit is not enough.
- Store secrets in a **secrets manager**: HashiCorp Vault (or its open-source fork **OpenBao**), AWS Secrets Manager, GCP Secret Manager, Azure Key Vault. They provide encryption, access control, audit logs and rotation.
- Deliver them at runtime: environment variables or mounted files injected by the platform. In Kubernetes, the **External Secrets Operator** syncs from a secrets manager into Kubernetes Secrets; **SOPS** or **Sealed Secrets** let you store encrypted secrets in Git for GitOps.
- Prefer **short-lived credentials** over static ones: IAM roles for workloads, and **OIDC federation** so CI pipelines get temporary cloud credentials without any stored key.
- Scan for leaks with tools like **gitleaks** or **TruffleHog** in pre-commit hooks and CI, and enable your Git host's secret scanning and push protection.

### Pillar 2: scanning code, dependencies, images and config

| Check | Acronym | Finds | Example tools |
| --- | --- | --- | --- |
| Static application security testing | **SAST** | Insecure code patterns: SQL injection, unsafe deserialisation | Semgrep, CodeQL, SonarQube |
| Software composition analysis | **SCA** | Known vulnerabilities (CVEs) in open-source dependencies | Dependabot, Renovate, Trivy, Grype, OSV-Scanner |
| Container image scanning | | Vulnerable OS packages and libraries in images | Trivy, Grype, Docker Scout |
| IaC and config scanning | | Misconfigured Terraform, Kubernetes, Dockerfiles | Trivy config, Checkov, KICS |
| Secret scanning | | Committed credentials | gitleaks, TruffleHog |
| Dynamic application security testing | **DAST** | Vulnerabilities in the running app via HTTP | OWASP ZAP |

A **CVE** (Common Vulnerabilities and Exposures) is a public ID for a known vulnerability, such as `CVE-2024-3094` (the xz backdoor). Its severity is often scored with **CVSS** (0 to 10). Scanners compare your package versions against vulnerability databases.

To keep noise manageable: fail the build only on **high or critical** issues that have a fix available, track the rest, and use smaller base images (distroless, Alpine, Chainguard/Wolfi, slim) so there is less to patch (see [[dockerfile-best-practices]]).

### Pillar 3: least privilege everywhere

The **principle of least privilege**: every identity gets only the permissions it needs, for only as long as it needs them. This limits the **blast radius** when something is compromised.

- **Cloud**: one IAM role per workload, scoped to specific actions and resources (see [[aws-core]]).
- **CI**: set the pipeline token to read-only by default and grant write per job; protect the main branch; require reviews.
- **Kubernetes**: RBAC roles per namespace; no `cluster-admin` for apps; NetworkPolicies to limit traffic (see [[kubernetes-networking-storage]]); enforce **Pod Security Standards** (levels `privileged`, `baseline`, `restricted`) with the built-in Pod Security Admission.
- **Containers**: run as a non-root user, read-only root filesystem, drop all Linux capabilities, no privilege escalation.

### Pillar 4: software supply-chain security

Modern apps are mostly other people's code: hundreds of dependencies, base images, GitHub Actions, build tools. Attacks increasingly target that chain: compromised packages on npm and PyPI, the **SolarWinds** build-system compromise (2020), the **xz utils** backdoor (2024), and the **tj-actions/changed-files** GitHub Action compromise (March 2025) that leaked CI secrets from thousands of repositories.

Key defences:

- **Pin** dependencies with lock files; pin container images by **digest** (`@sha256:...`) and third-party CI actions by full commit SHA, not by a moving tag.
- **SBOM** (Software Bill of Materials): a machine-readable list of every component and version in an artifact, in **SPDX** or **CycloneDX** format. When the next big CVE drops, you can answer "are we affected?" in minutes. Generated by tools such as **Syft** or Trivy.
- **Signing**: **Sigstore**'s **cosign** signs container images and other artifacts. With **keyless** signing, CI proves its identity via OIDC, gets a short-lived certificate, and the signature is recorded in the public **Rekor** transparency log. The cluster then verifies signatures before running images (with an **admission controller** such as Kyverno or the Sigstore policy-controller).
- **Provenance**: signed metadata describing how, where and from what source an artifact was built. **SLSA** (Supply-chain Levels for Software Artifacts) defines build levels: L1 provenance exists, L2 it is signed by a hosted build platform, L3 the build platform is hardened against tampering.

```mermaid
sequenceDiagram
  participant D as Developer
  participant CI as CI pipeline
  participant R as Registry
  participant K as Cluster admission
  D->>CI: push commit or open PR
  CI->>CI: secret scan, SAST, SCA
  CI->>CI: build image, scan image, make SBOM
  CI->>R: push image by digest
  CI->>R: attach signature, SBOM, provenance
  K->>R: on deploy, fetch signature
  K->>K: verify signer identity and policy
  K-->>D: run Pod, or reject if unsigned
```

Frameworks that tie this together: the **NIST SSDF** (Secure Software Development Framework), **OWASP SAMM** and the **OWASP Top 10** for application risks.

## Example

Requirements: Docker, Git. Tools run from their official container images so you do not need to install them. Outputs are trimmed and versions will differ.

### 1. Catch a leaked secret before it ships

```bash
mkdir leak-demo && cd leak-demo && git init -q
# A fake API key: high-entropy, but not a real credential
echo 'PAYMENT_API_KEY = "Zk8qT2vLw9XrB4nM7pJc3HdY6sFa1Ge5"' > config.py
git add config.py && git commit -qm "add config"

docker run --rm -v "$PWD:/repo" zricethezav/gitleaks:latest git /repo -v
echo "exit code: $?"
```

Expected output:

```text
Finding:     PAYMENT_API_KEY = "Zk8qT2vLw9XrB4nM7pJc3HdY6sFa1Ge5"
Secret:      Zk8qT2vLw9XrB4nM7pJc3HdY6sFa1Ge5
RuleID:      generic-api-key
Entropy:     5.000000
File:        config.py
Line:        1
Commit:      3c1f9e2...
...
INF 1 commits scanned.
WRN leaks found: 1
exit code: 1
```

The non-zero exit code fails a CI job. The fix is to load the value from the environment (`os.environ["PAYMENT_API_KEY"]`), and, if it was a real key, revoke it at the provider: it is already in Git history. Run the same check as a **pre-commit hook** so it never reaches the remote. (Gitleaks 8.19+ uses the `git` and `dir` subcommands; older docs show `detect`.)

### 2. Scan an image and a Dockerfile with Trivy

```dockerfile
# Dockerfile
FROM python:3.9-slim                 # deliberately old base image
RUN pip install flask==2.0.0         # deliberately old dependency
COPY app.py /app.py
CMD ["python", "/app.py"]            # runs as root: a misconfiguration
```

```bash
echo 'print("hi")' > app.py
docker build -q -t demo:bad .

# 1) vulnerabilities, failing only on fixable HIGH/CRITICAL findings
docker run --rm -v /var/run/docker.sock:/var/run/docker.sock aquasec/trivy:latest \
  image --severity HIGH,CRITICAL --ignore-unfixed --exit-code 1 demo:bad
echo "exit code: $?"

# 2) misconfigurations in the Dockerfile
docker run --rm -v "$PWD:/src" aquasec/trivy:latest config /src
```

Expected output (abridged; CVE IDs and counts depend on the date):

```text
demo:bad (debian ...)
Total: 9 (HIGH: 8, CRITICAL: 1)
┌──────────────┬────────────────┬──────────┬───────────────────┬───────────────┐
│   Library    │ Vulnerability  │ Severity │ Installed Version │ Fixed Version │
├──────────────┼────────────────┼──────────┼───────────────────┼───────────────┤
│ ...          │ CVE-2025-xxxxx │ HIGH     │ ...               │ ...           │
Python (python-pkg)
│ flask        │ CVE-2023-30861 │ HIGH     │ 2.0.0             │ 2.3.2, 2.2.5  │
exit code: 1

Dockerfile (dockerfile)
Failures: 2 (UNKNOWN: 0, LOW: 1, MEDIUM: 0, HIGH: 1, CRITICAL: 0)
AVD-DS-0002 (HIGH): Specify at least 1 USER command in Dockerfile with non-root user as argument
AVD-DS-0026 (LOW): Add HEALTHCHECK instruction in your Dockerfile
```

Fix by upgrading the base image (`python:3.13-slim`) and dependencies, adding `USER 10001`, and rebuilding; the scan should then pass. In CI, run the image scan right after the build and before the push.

### 3. Supply chain: SBOM, signature, and a hardened deploy

Run a local registry, push the image by digest, generate an SBOM and sign the image with cosign.

```bash
docker run -d -p 5000:5000 --name registry registry:2
docker tag demo:bad localhost:5000/demo:1.0 && docker push -q localhost:5000/demo:1.0
DIGEST=$(docker inspect --format '{{index .RepoDigests 0}}' localhost:5000/demo:1.0)
echo $DIGEST

# SBOM in SPDX JSON format
docker run --rm --network host anchore/syft:latest $DIGEST -o spdx-json > sbom.spdx.json
python3 -c "import json; d=json.load(open('sbom.spdx.json')); print(len(d['packages']), 'packages')"

# Key-pair signing (keyless OIDC signing is preferred in CI)
docker run --rm -it -v "$PWD:/w" -w /w gcr.io/projectsigstore/cosign:latest generate-key-pair
docker run --rm -it --network host -v "$PWD:/w" -w /w gcr.io/projectsigstore/cosign:latest \
  sign --key cosign.key --yes $DIGEST                    # sign the digest, never a tag
docker run --rm --network host -v "$PWD:/w" -w /w gcr.io/projectsigstore/cosign:latest \
  verify --key cosign.pub $DIGEST > /dev/null && echo "signature OK"
```

Expected output:

```text
localhost:5000/demo@sha256:7d3b...e91a
183 packages
Enter password for private key:
Private key written to cosign.key
Public key written to cosign.pub
Pushing signature to: localhost:5000/demo
Verification for localhost:5000/demo@sha256:7d3b...e91a --
The following checks were performed on each of these signatures:
  - The cosign claims were validated
  - Existence of the claims in the transparency log was verified offline
  - The signatures were verified against the specified public key
signature OK
```

Note that signing also records an entry in the public Rekor transparency log (only the digest and signature, not your image). Finally, deploy with least privilege. This Pod spec passes the Kubernetes `restricted` Pod Security Standard:

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: demo
  namespace: apps      # namespace labelled pod-security.kubernetes.io/enforce=restricted
spec:
  automountServiceAccountToken: false     # app does not call the Kubernetes API
  securityContext:
    runAsNonRoot: true
    runAsUser: 10001
    seccompProfile: { type: RuntimeDefault }
  containers:
    - name: app
      image: registry.example.com/demo@sha256:7d3b...e91a   # pinned by digest
      securityContext:
        allowPrivilegeEscalation: false
        readOnlyRootFilesystem: true
        capabilities: { drop: ["ALL"] }
```

And a CI job that authenticates to AWS without stored keys, using OIDC:

```yaml
# .github/workflows/deploy.yml (excerpt)
permissions:
  contents: read        # default token is read-only
  id-token: write       # allow requesting an OIDC token for this job
jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@<full-commit-sha>   # pin third-party actions by SHA
      - uses: aws-actions/configure-aws-credentials@<full-commit-sha>
        with:
          role-to-assume: arn:aws:iam::123456789012:role/gha-deploy
          aws-region: eu-west-1
```

The AWS role's trust policy only accepts tokens from this repository's `main` branch, so a fork or another branch cannot assume it.

## Pitfalls

- **Deleting a leaked secret instead of rotating it.** Once pushed, assume it is compromised: it is in history, forks, caches and possibly attacker logs. Revoke and rotate first, then clean history if needed.
- **Scanners that fail every build.** Hundreds of low-severity, unfixable findings teach teams to ignore or disable the scanner. Gate on fixable high and critical issues, triage the rest on a schedule, and record accepted risks with an expiry date.
- **Scanning only at build time.** New CVEs are published daily against images that were clean when built. Rescan images in your registry and running workloads regularly.
- **Trusting mutable tags.** `nginx:latest`, `node:22` and `actions/checkout@v4` can point to different content tomorrow. Pin by digest or commit SHA and let Renovate or Dependabot propose updates.
- **Over-privileged CI.** Pipelines often hold admin credentials for production, making them a prime target. Use OIDC with narrowly scoped roles, separate deploy credentials per environment, and avoid running untrusted pull-request code with secrets available.
- **Thinking Kubernetes Secrets are secure by default.** They are base64-encoded and readable by anyone with `get secrets`. Enable encryption at rest, restrict RBAC, and source them from a real secrets manager.
- **Running containers as root.** A container escape or app bug then has far more power. Set a non-root `USER`, drop capabilities, and enforce the `restricted` Pod Security level.
- **Treating security as a one-off project.** Without owners, metrics (open critical vulnerabilities, time to patch) and regular review, controls decay. Make findings visible in the same backlog as other work.

> **Note:** Assume something will eventually leak or be compromised. Short-lived credentials, least privilege, pinned and signed artifacts, and fast rotation keep that inevitable mistake small.

## Revision questions

<details>
<summary>What does "shift left" mean, and why is it cheaper?</summary>

It means running security checks earlier in the lifecycle: in the editor, pre-commit and pull requests instead of just before release. Issues found while the code is fresh are faster to fix, cheaper than redesigns late in the project, and never reach production.

</details>

<details>
<summary>What is the difference between SAST, SCA and DAST?</summary>

SAST analyses your own source code for insecure patterns without running it. SCA checks the versions of third-party dependencies against known vulnerability databases. DAST attacks the running application from the outside over HTTP, like a real attacker would.

</details>

<details>
<summary>What is an SBOM and how does it help when a new critical CVE is announced?</summary>

A Software Bill of Materials lists every component and version inside an artifact, in a standard format like SPDX or CycloneDX. When a CVE is announced you search your stored SBOMs for the affected package and version to find every impacted image within minutes, instead of rebuilding or inspecting each one.

</details>

<details>
<summary>Why sign the image digest rather than the tag?</summary>

A tag is a movable pointer that can later be pointed at different content, while a digest is a hash of the exact content. Signing the digest binds the signature to those exact bytes, so verification proves the image has not been swapped or tampered with.

</details>

<details>
<summary>What would happen if a developer committed an AWS access key to a public repo and then force-pushed to remove it?</summary>

The key is very likely already compromised: automated scanners harvest public commits within minutes, and the commit may survive in forks, clones, caches and pull-request refs. The key must be deactivated and rotated immediately, and CloudTrail checked for any use of it.

</details>

<details>
<summary>How does OIDC federation remove long-lived cloud keys from CI?</summary>

The CI platform issues a signed, short-lived identity token describing the job (repository, branch). The cloud provider trusts that issuer and exchanges the token for temporary credentials of a role whose trust policy matches those claims. Nothing permanent is stored in CI secrets.

</details>

<details>
<summary>Practical: add a step to a pipeline that fails if the image `app:ci` has fixable critical vulnerabilities.</summary>

```bash
trivy image --severity CRITICAL --ignore-unfixed --exit-code 1 app:ci
```

A non-zero exit code fails the CI job; `--ignore-unfixed` avoids blocking on issues with no available fix.

</details>

## Related

- [[ci-cd-pipelines]]
- [[dockerfile-best-practices]]
- [[aws-core]]
- [[kubernetes-networking-storage]]
- [[backend/api-security]]
- [[sre-incidents]]
