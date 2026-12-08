---
title: "Container registries and artifact management"
summary: "Where build outputs live and how to trust them: container registries (Docker Hub, ECR, GHCR), image tags versus digests, immutability, semantic versioning, package registries, and supply-chain safety with cosign signatures and SBOMs."
parent: ci-cd-pipelines
order: 40
level: intermediate
tags: [devops, ci-cd, docker, registry, supply-chain]
updated: 2026-12-08
sources:
  - https://docs.docker.com/docker-hub/
  - https://docs.aws.amazon.com/AmazonECR/latest/userguide/what-is-ecr.html
  - https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-container-registry
  - https://semver.org/
  - https://docs.sigstore.dev/cosign/signing/overview/
  - https://github.com/opencontainers/distribution-spec
  - https://spdx.dev/
---

## TL;DR

A CI pipeline turns source code into **artifacts**: container images, packages, binaries. A **registry** stores them so that any environment can pull the exact same bytes later. Tag images with versions (and pin deployments to the immutable **digest**), make release tags immutable, number releases with **semantic versioning**, and add trust with **cosign** signatures and **SBOMs** (lists of everything inside the image). The principle is "build once, promote the same artifact through staging to production".

## Core idea

### What is an artifact?

An **artifact** is any file produced by a build that you want to keep and deploy: a Docker image, a JAR, an npm tarball, a Python wheel, a Helm chart, a compiled binary, a Terraform module. Rebuilding for every environment is risky, because a new build may differ (a dependency changed, a base image moved). So the rule in [[ci-cd-pipelines]] is: **build once, store, promote**. Staging and production deploy the identical artifact, differing only in configuration.

Storing artifacts in a build server's temporary workspace does not work, since they vanish. Artifact storage must be durable, access-controlled, versioned and fast to pull. That is the job of registries.

### Container registries

A **container registry** is a server that stores and serves container images over the **OCI Distribution** API, which all the tools in [[docker-basics]] speak. An image reference has this shape:

```text
registry/namespace/repository:tag       ghcr.io/acme/web:1.4.2
registry/namespace/repository@digest    ghcr.io/acme/web@sha256:3f1a...
```

Key terms:

- **Repository**: a named collection of related image versions, e.g. `acme/web`.
- **Tag**: a human-readable, *movable* label such as `1.4.2` or `latest`. A tag is a pointer, and it can be re-pointed to a different image.
- **Digest**: the `sha256:` hash of the image **manifest**. It is content-addressed and immutable: the same digest always means the same bytes.
- **Manifest**: a JSON document listing the image's layers and config. A **manifest list** (image index) maps one tag to several platform images, such as `linux/amd64` and `linux/arm64`.

Popular registries:

| Registry | Host | Notes |
| --- | --- | --- |
| **Docker Hub** | `docker.io` | Default for `docker pull nginx`. Free public repos; anonymous and free-tier pulls are rate limited, so authenticate in CI. |
| **Amazon ECR** | `<account>.dkr.ecr.<region>.amazonaws.com` | Private by default, IAM-based access (see [[aws-vpc-iam]]), image scanning, lifecycle policies, cross-Region replication. |
| **GitHub Container Registry (GHCR)** | `ghcr.io` | Tied to GitHub repos and orgs; the built-in `GITHUB_TOKEN` can push from Actions. |
| **Others** | GitLab, Google Artifact Registry, Azure ACR, Harbor, Quay | Harbor is a popular self-hosted option. |

Pick the registry closest to where you run: ECR for ECS or EKS, GHCR for open-source projects, a self-hosted registry or pull-through cache for air-gapped or rate-limit-sensitive setups.

### Tagging strategy and immutability

Tags are labels you design. Good practice is to push several tags for one image:

- **Immutable version tag**: `1.4.2`, set once on release and never moved.
- **Commit tag**: the short git SHA, e.g. `sha-9f3c2a1`, which ties an image to the exact source (see [[git-workflows]]).
- **Moving convenience tags**: `1.4`, `1`, `main`, `latest`. These move on purpose.

The danger is **tag mutability**: if `app:1.4.2` can be overwritten, then what runs in production today can differ from what you tested yesterday. Defences:

- Turn on **tag immutability** where supported (ECR repository setting `IMMUTABLE`; ECR can also exempt specific tag patterns such as `latest`).
- **Never deploy `latest`** to real environments.
- **Pin by digest** in manifests and Helm values (`image: web@sha256:...`). A digest cannot change, so a deploy is exactly reproducible (see [[deployment-strategies]] and [[kubernetes-basics]]).
- Use **lifecycle policies** to delete old untagged images or keep the last N, because registries bill for storage (see [[cloud-cost-finops]]).

### Semantic versioning

**Semantic Versioning (SemVer)** numbers releases as `MAJOR.MINOR.PATCH`:

| Part | Increment when | Example |
| --- | --- | --- |
| MAJOR | You make incompatible (breaking) API changes | `1.4.2` to `2.0.0` |
| MINOR | You add backwards-compatible features | `1.4.2` to `1.5.0` |
| PATCH | You make backwards-compatible bug fixes | `1.4.2` to `1.4.3` |

Extras: a **pre-release** suffix (`2.0.0-rc.1`) sorts before the final release, and **build metadata** (`+build.5`) is ignored for precedence. Version `0.y.z` means "anything may change". Version `1.0.0` declares a stable public API.

Pair SemVer with **Conventional Commits** (`feat:`, `fix:`, `feat!:`) and tools like `semantic-release` or release-please so a pipeline can decide the next version from commit messages and cut a git tag, which then triggers the build and push of the image with matching tags. Note that SemVer is for things with a public contract (libraries, APIs). Many deployed services use commit SHAs or dates (CalVer, e.g. `2026.12.1`) instead.

### Package registries

Registries exist for every ecosystem: **npm**, **PyPI**, **Maven Central**, **NuGet**, **RubyGems**, **crates.io**, plus OCI registries that also host Helm charts. Organisations usually add a private layer:

- **Private registries** for internal packages: GitHub Packages, GitLab Package Registry, AWS CodeArtifact, Google Artifact Registry, **JFrog Artifactory** and **Sonatype Nexus**.
- **Proxy/mirror (pull-through cache)**: your registry fetches from the public one once and caches it. This speeds builds, survives upstream outages, and gives one place to scan or block bad packages.
- **Dependency confusion** defence: when a private package name also exists publicly, a build might pull the attacker's public one. Configure scoped names (`@acme/utils`) and make the private registry authoritative for your namespace.

### Signing and SBOMs: trusting what you deploy

Pushing an image does not prove who built it or what is inside. Two practices fix that.

**Image signing.** A **signature** is cryptographic proof that a specific digest was produced by an identity you trust. **Sigstore cosign** is the common tool. In **keyless signing**, the CI job proves its identity through OIDC (for example, "this GitHub Actions workflow in repo acme/web"), a short-lived certificate is issued by the Fulcio CA, and the signature is recorded in the public Rekor transparency log. No long-lived private key has to be stored. The signature is stored in the registry next to the image, and a policy engine (Kubernetes admission controllers such as Kyverno or Sigstore policy-controller) can refuse to run unsigned images.

**SBOM (Software Bill of Materials).** An SBOM is a machine-readable inventory of every package and version inside an artifact, in **SPDX** or **CycloneDX** format. Tools such as **Syft**, **Trivy** and `docker buildx --sbom` generate them. SBOMs let you answer "are we affected by the new library CVE?" in minutes and feed vulnerability scanners. You can attach an SBOM to the image as a signed **attestation** (`cosign attest`). More on this in [[security-devsecops]].

```mermaid
flowchart LR
  S["Source commit"] --> B["CI build"]
  B --> I["Image"]
  I --> P["Push to registry"]
  P --> G["Sign with cosign"]
  P --> M["Generate SBOM"]
  G --> R[("Registry<br/>image + signature + SBOM")]
  M --> R
  R --> V{"Admission policy<br/>verifies signature"}
  V -->|"valid"| D["Deploy by digest"]
  V -->|"missing or bad"| X["Reject"]
```

### Promotion across environments

```mermaid
flowchart LR
  A["Build 9f3c2a1"] --> T["Test and scan"]
  T --> ST["Staging<br/>digest sha256:3f1a"]
  ST -->|"approval"| PR["Production<br/>same digest"]
```

Promotion means moving or re-tagging the *same digest* (for example, add the tag `1.4.2` after tests pass, or copy it from a staging repository to a production one), not rebuilding. This keeps what you tested identical to what you ship.

## Explained simply

Think of a bakery. The **registry** is the warehouse where finished loaves (images) are stored on labelled shelves (repositories). A **tag** is a sticky note saying "Sourdough, v2". Sticky notes can be peeled off and moved to a different loaf, which is why shops that care use the **digest**: a unique barcode printed on the loaf itself that can never be reassigned.

**Semantic versioning** is the recipe-numbering rule: change the pack size slightly (patch), add a new topping (minor), switch from wheat to rye so some customers can no longer eat it (major). A **signature** is the baker's sealed stamp on the bag, proving the loaf left their kitchen untouched, and the **SBOM** is the ingredients list on the label, so if someone finds a peanut recall you instantly know which loaves are affected. **Promotion** is delivering the very same loaf that passed taste testing to the customer, not baking a fresh one and hoping it tastes the same.

## Example

Prerequisites: Docker with Buildx, the GitHub CLI or a personal access token with `write:packages`, **cosign v2**, and **Syft**. Replace `OWNER` with your lowercase GitHub user or org.

### 1. Build, tag and push to GHCR, then pin by digest

```bash
# Log in using a token with write:packages (reads the token from stdin, never on the command line)
echo "$GHCR_TOKEN" | docker login ghcr.io -u OWNER --password-stdin

SHA=$(git rev-parse --short HEAD)      # e.g. 9f3c2a1
IMG=ghcr.io/OWNER/web

docker build -t $IMG:1.4.2 -t $IMG:sha-$SHA -t $IMG:1.4 .
docker push --all-tags $IMG            # pushes all three tags (same image, same digest)

# The digest is the immutable identity of this image
docker buildx imagetools inspect $IMG:1.4.2 --format '{{json .Manifest.Digest}}'
```

Expected output:

```text
"sha256:3f1a8c0d5e7b9a21c4d6e8f0a1b2c3d4e5f60718293a4b5c6d7e8f9012345678"
```

Deploy with `image: ghcr.io/OWNER/web@sha256:3f1a...` and the running bytes can never silently change. Check that tags and digest agree with `docker buildx imagetools inspect $IMG:sha-$SHA`; the digest should be identical.

### 2. Make an ECR repository immutable with a lifecycle rule

```bash
export AWS_REGION=eu-west-1

# IMMUTABLE: pushing an existing tag again fails instead of overwriting it
aws ecr create-repository --repository-name acme/web \
  --image-tag-mutability IMMUTABLE \
  --image-scanning-configuration scanOnPush=true

# Keep only the 20 most recent images to control storage cost
cat > lifecycle.json <<'EOF'
{ "rules": [{
    "rulePriority": 1,
    "description": "keep last 20 images",
    "selection": { "tagStatus": "any", "countType": "imageCountMoreThan", "countNumber": 20 },
    "action": { "type": "expire" }
}]}
EOF
aws ecr put-lifecycle-policy --repository-name acme/web \
  --lifecycle-policy-text file://lifecycle.json

# Authenticate Docker to ECR using IAM credentials (token valid 12 hours)
aws ecr get-login-password | docker login --username AWS --password-stdin \
  123456789012.dkr.ecr.$AWS_REGION.amazonaws.com
docker tag acme-web:1.4.2 123456789012.dkr.ecr.$AWS_REGION.amazonaws.com/acme/web:1.4.2
docker push 123456789012.dkr.ecr.$AWS_REGION.amazonaws.com/acme/web:1.4.2
docker push 123456789012.dkr.ecr.$AWS_REGION.amazonaws.com/acme/web:1.4.2   # second push, same tag
```

Expected output of the repeated push:

```text
tag invalid: The image tag '1.4.2' already exists in the 'acme/web' repository and cannot be overwritten because the repository is immutable
```

The first push succeeded and the second was rejected, so `1.4.2` can never be quietly replaced. A new fix must ship as `1.4.3`.

### 3. Sign with cosign (keyless) and attach an SBOM

```bash
IMG=ghcr.io/OWNER/web
DIGEST=$(docker buildx imagetools inspect $IMG:1.4.2 --format '{{json .Manifest.Digest}}' | tr -d '"')

# Generate an SPDX SBOM for the image using Syft
syft $IMG@$DIGEST -o spdx-json > sbom.spdx.json
grep -c '"SPDXID"' sbom.spdx.json      # rough count of packages and relationships

# Sign the digest (not the tag!). In GitHub Actions this uses the workflow's OIDC identity;
# on a laptop it opens a browser to log in with Google, GitHub or Microsoft.
cosign sign --yes $IMG@$DIGEST

# Attach the SBOM as a signed attestation
cosign attest --yes --type spdxjson --predicate sbom.spdx.json $IMG@$DIGEST

# Verify: pin who is allowed to have signed this
cosign verify $IMG@$DIGEST \
  --certificate-identity-regexp '^https://github.com/OWNER/web/\.github/workflows/.*@refs/heads/main$' \
  --certificate-oidc-issuer https://token.actions.githubusercontent.com
```

Expected output of the verify step (abridged):

```text
Verification for ghcr.io/OWNER/web@sha256:3f1a... --
The following checks were performed on each of these signatures:
  - The cosign claims were validated
  - Existence of the claim in the transparency log was verified offline
  - The code-signing certificate was verified using trusted certificate authority certificates
```

The same signing step in a GitHub Actions job needs `permissions: id-token: write` and `packages: write`, plus the `sigstore/cosign-installer` action. Verification fails if the image was changed, signed by a different workflow, or not signed at all.

## Pitfalls

- **Deploying `latest` or other moving tags.** You cannot tell what is running or roll back reliably. Deploy immutable version tags, ideally pinned by digest.
- **Signing a tag instead of a digest.** A tag can be moved after signing. Always sign and verify `image@sha256:...`.
- **Rebuilding for each environment.** The production build may differ from the tested one. Build once and promote the same digest.
- **Unbounded registry growth.** Every commit pushes layers and storage costs creep up. Add lifecycle or retention policies, but keep any digest still deployed or needed for rollback.
- **Hitting Docker Hub rate limits in CI.** Anonymous pulls from shared runner IPs get throttled. Authenticate, use a pull-through cache such as ECR's, or mirror base images into your own registry.
- **Misusing SemVer.** Bumping only the patch for a breaking change breaks consumers. Decide versions from the change type, and automate it with Conventional Commits.
- **Treating an SBOM as a security result.** It is an inventory, not a verdict. Pair it with vulnerability scanning and policy, and regenerate it for each build.

> **Note:** Images in public registries carry no guarantee of safety. Prefer official or verified publishers, pin base images by digest, scan them, and keep long-lived registry credentials out of CI by using the platform's built-in token or OIDC federation.

## Revision questions

<details>
<summary>What is the difference between an image tag and a digest?</summary>

A tag is a movable, human-readable label that can be re-pointed to another image. A digest is the SHA-256 hash of the image manifest, so it uniquely and permanently identifies exact content. Pinning by digest guarantees reproducible deployments.

</details>

<details>
<summary>Why "build once, promote everywhere", and how do you promote an image?</summary>

Rebuilding per environment can produce different artifacts, so what you test is not what you ship. Instead, build one image, store it, and move the same digest through staging to production by adding tags or copying it between repositories after checks and approvals pass.

</details>

<details>
<summary>When do you bump MAJOR, MINOR and PATCH in SemVer?</summary>

MAJOR for breaking changes to the public API, MINOR for backwards-compatible new features, PATCH for backwards-compatible bug fixes. Pre-release tags like `-rc.1` mark unstable candidates, and `0.y.z` signals an unstable API.

</details>

<details>
<summary>How does keyless signing with cosign work, and why is it useful?</summary>

The CI job obtains an OIDC token proving its identity, cosign exchanges it for a short-lived certificate from Fulcio, signs the image digest, and logs the signature in the Rekor transparency log. No private key needs storing. Consumers verify the signature against an expected identity and issuer, rejecting images from unexpected sources.

</details>

<details>
<summary>What is an SBOM and what do you use it for?</summary>

A Software Bill of Materials is a machine-readable list (SPDX or CycloneDX) of all components and versions in an artifact. It is used to find affected systems when a vulnerability is announced, to feed scanners and to meet compliance requirements.

</details>

<details>
<summary>What is tag immutability and why enable it?</summary>

It is a registry setting (for example ECR's `IMMUTABLE`) that rejects pushes to a tag that already exists. It prevents accidental or malicious overwriting of release tags, so a version number always refers to the same image.

</details>

## Related

- [[ci-cd-pipelines]] for the pipeline that produces and pushes artifacts
- [[docker-basics]] for images, layers and the Docker CLI
- [[dockerfile-best-practices]] for building small, reproducible images
- [[security-devsecops]] for scanning, supply-chain security and policy
- [[helm]] for storing charts in OCI registries
- [[deployment-strategies]] for rolling out and rolling back specific versions
- [[aws-vpc-iam]] for IAM permissions that control ECR access
