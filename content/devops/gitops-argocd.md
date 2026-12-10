---
title: "GitOps and Argo CD"
summary: "GitOps keeps the desired state of your infrastructure in Git and lets an in-cluster controller pull it into place. Learn the four principles, Argo CD Applications and sync, Flux, app-of-apps, drift detection and promotion."
parent: ci-cd-pipelines
order: 30
level: intermediate
tags: [devops, gitops, kubernetes, argocd]
updated: 2026-12-09
sources:
  - https://opengitops.dev/
  - https://argo-cd.readthedocs.io/en/stable/
  - https://argo-cd.readthedocs.io/en/stable/operator-manual/cluster-bootstrapping/
  - https://argo-cd.readthedocs.io/en/stable/user-guide/auto_sync/
  - https://fluxcd.io/flux/
  - https://argo-cd.readthedocs.io/en/stable/operator-manual/applicationset/
---

## TL;DR

**GitOps** means Git is the single source of truth for what should be running: you change a YAML file in a repository, and a **controller** inside the cluster notices and makes the cluster match. Instead of your CI pipeline pushing changes into production (**push**), the cluster pulls and continuously reconciles them (**pull**), which gives you an audit trail, easy rollbacks with `git revert`, and automatic correction of manual drift. **Argo CD** and **Flux** are the two main open-source tools; both are CNCF graduated projects.

## Explained simply

### The problem, before any jargon

You run an app on Kubernetes, a system that runs containers on a group of machines (a **cluster**) and keeps them running according to YAML files that describe what you want. The usual way to ship a new version is a CI pipeline whose last step runs `kubectl apply` against the cluster. That works, but it causes three quiet problems:

- The pipeline needs keys that can change anything in production. Anyone who breaks into CI gets those keys too.
- Nobody can say for sure what is running right now. The repository says one thing, but someone may have edited the cluster by hand at 2 a.m. during an incident.
- That hand edit is invisible. It survives until the next deploy silently overwrites it, or it never gets undone at all.

**GitOps** fixes this by making a Git repository the one place where "what should be running" is written down, and putting a small program inside the cluster whose only job is to make the cluster match that repository, over and over. **Argo CD** is the most popular such program; **Flux** is the other big one.

### The picture to keep in your head

Think of a model railway club with a printed track plan pinned to the wall.

- The **plan on the wall** is the Git repository. It holds the **desired state**: what the layout should look like.
- The **track on the table** is the cluster. It is the **actual state**: what really exists.
- A volunteer walks the layout every few minutes holding the plan. That volunteer is the **controller** (Argo CD). Comparing plan and track and fixing the gap is the **reconciliation loop**.
- Any difference between plan and track is **drift**. If a member quietly adds a siding that is not on the plan, the volunteer notices. With **self-heal** turned on, the volunteer removes it.
- To change the layout, you do not touch the track. You redraw the plan, another member reviews the drawing (a **pull request**), and then it is pinned up. The volunteer builds the new junction.
- Nobody from outside the room rushes in with a toolbox. The person already in the room does the work. This is the **pull model**: the cluster fetches changes, instead of CI pushing them in (**push model**).

The plan's revision history tells you who changed what, when and why. Rolling back means pinning the old drawing back up (`git revert`).

Where the analogy breaks: the volunteer does not check "every few minutes" by choice. Argo CD polls Git about every 3 minutes by default, and a Git webhook makes it react almost instantly.

### Step by step: shipping version 1.5.0 of a shop

Say a `shop` service runs version `1.4.0` in production. The team keeps two repositories: an **application repo** (code, Dockerfile, CI) and a **config repo** (Kubernetes YAML for each environment).

1. A developer merges a code change in the application repo. CI builds, tests and pushes a container image tagged `1.5.0`. CI does **not** touch the cluster.
2. CI (or an image-update tool) commits to the config repo, changing the staging file so its image tag reads `1.5.0`.
3. Inside the cluster, Argo CD has an **Application**: a small YAML object that says "take the files in this repo folder and keep them applied in this cluster namespace". On its next check it sees the staging folder changed. The app turns **OutOfSync** (Git and cluster differ).
4. Staging has **automated sync** on, so Argo CD applies the change. A **sync** is simply "apply what Git says". The app turns **Synced**.
5. The pods start. Argo CD also tracks **health** separately: `Progressing` while pods start, then `Healthy`. If the new pods crash, the app is still `Synced` but `Degraded`.
6. Staging looks good. Someone opens a pull request changing the production folder's tag from `1.4.0` to `1.5.0`. A second person approves it. That review is the change-approval gate.
7. After merge, production goes OutOfSync, Argo CD syncs it, and the new version rolls out.
8. An hour later a bug appears. Someone runs `git revert` on that commit. Argo CD sees the tag back at `1.4.0` and rolls back.

| Moment | Git says | Cluster has | Sync status |
| --- | --- | --- | --- |
| Before step 6 | 1.4.0 | 1.4.0 | Synced |
| After merge (step 7) | 1.5.0 | 1.4.0 | OutOfSync |
| After sync | 1.5.0 | 1.5.0 | Synced |
| After revert (step 8) | 1.4.0 | 1.5.0, then 1.4.0 | OutOfSync, then Synced |

Moving a version from staging to production this way is called **promotion**, and in GitOps it is always a Git change.

### The two switches that make it automatic

Automated sync has two extra settings, both off by default because they can delete or overwrite things:

- **`prune`**: if a file is removed from Git, delete the matching object from the cluster. Without it, removed things linger.
- **`selfHeal`**: if someone edits the cluster directly (for example scales a Deployment from 1 to 5 replicas by hand), put it back to what Git says within seconds.

Some fields are changed on purpose by other programs. An autoscaler changes the replica count, for instance. You tell Argo CD to ignore those fields (`ignoreDifferences`) so the two do not fight forever.

### Managing many apps at once

One Application per service gets tedious with dozens of services and several clusters. Two patterns help:

- **App of apps**: one root Application whose folder contains other Application files. You apply the root by hand once and everything else appears from Git. This is how a fresh cluster is set up (**bootstrapped**).
- **ApplicationSet**: a template that generates many Applications, for example one per environment or one per cluster.

Secrets need special care, because Git history is forever. You commit an encrypted version (Sealed Secrets, SOPS) or only a reference to a secret stored in a vault (External Secrets Operator).

### How you will use this

- When you deploy: you open a pull request to the config repo, never run `kubectl apply` against production.
- When an app shows `OutOfSync`: Git and the cluster differ, either a new commit or a hand edit.
- When an app shows `Synced` but users see errors: check health, because sync only means "matches Git", not "works".
- When you need to roll back: `git revert` the commit, and the controller does the rest.
- When you see CI holding cluster-admin credentials: that is the push model, and the thing GitOps removes.

## Core idea

### The problem GitOps solves

In a classic pipeline the last step is `kubectl apply` or `helm upgrade`, run from CI. That means CI needs powerful credentials for every cluster, nobody can easily tell what is actually running versus what the repository says, and if someone edits a Deployment by hand during an incident the change is invisible and silently survives until the next deploy overwrites it.

GitOps flips this around. The repository holds the **desired state** (what you want), the cluster holds the **actual state** (what exists), and a **reconciliation loop** keeps comparing the two and closing the gap.

### The four OpenGitOps principles

Defined by the OpenGitOps working group (v1.0):

1. **Declarative**: the system is described by declaring the desired state (Kubernetes YAML, Helm charts, Kustomize), not by a script of commands.
2. **Versioned and immutable**: the desired state is stored in a system that keeps full history and cannot be silently rewritten, in practice Git.
3. **Pulled automatically**: software agents automatically pull the desired state from the source.
4. **Continuously reconciled**: agents continuously observe actual state and try to apply the desired state.

### Push versus pull deployment

```mermaid
flowchart LR
  subgraph Push["Push model"]
    A1["Developer"] --> B1["CI pipeline"]
    B1 -->|"kubectl apply with cluster credentials"| C1["Cluster"]
  end
  subgraph Pull["Pull model (GitOps)"]
    A2["Developer"] --> B2["Git repository"]
    D2["Controller in cluster"] -->|"fetch and compare"| B2
    D2 -->|"apply and reconcile"| C2["Cluster"]
  end
```

| | Push (CI deploys) | Pull (GitOps) |
| --- | --- | --- |
| Who applies changes | CI runner, once per pipeline run | Controller in the cluster, continuously |
| Cluster credentials | Stored in CI, reachable from outside | Stay inside the cluster; only read access to Git is needed |
| Drift (manual edits) | Not detected until the next deploy | Detected and optionally auto-reverted |
| Rollback | Re-run an old pipeline | `git revert`, the controller applies it |
| Audit trail | CI logs | Git history: who, what, when, why, plus review |

CI still has a job: build, test, scan and push the container image, then update the Git repository (usually the image tag) so the controller can see a new desired state. This separates **CI** (produce an artifact) from **CD** (deliver it).

### Two repositories, not one

A common layout separates the **application repository** (source code, Dockerfile, CI) from a **config repository** (Kubernetes manifests or Helm values per environment). Reasons: deployment history stays clean, CI commits that bump image tags do not trigger code pipelines in a loop, and access control can differ (everyone can open a PR to config, only a few can merge to the production folder).

```text
config-repo/
  apps/
    shop/
      base/                # shared manifests
      overlays/
        staging/           # kustomize patches: replicas, image tag, hostnames
        production/
```

### Argo CD in one picture

**Argo CD** (the current major line is 3.x) is a declarative GitOps controller for Kubernetes with a web UI, a CLI (`argocd`) and an API. It runs in the cluster, usually in the `argocd` namespace.

Core objects:

- **Application**: a custom resource that says "take the manifests from this **source** (repository URL, path, revision) and keep them applied in this **destination** (cluster and namespace)."
- **Project** (`AppProject`): a group of applications with guardrails, such as which repositories, clusters and namespaces they may use. The `default` project allows everything, so real setups create their own.
- **Source types**: plain YAML directories, **Helm** charts, **Kustomize** overlays, **Jsonnet**, or a plugin.
- **Sync status**: `Synced` (live state matches Git) or `OutOfSync`.
- **Health status**: `Healthy`, `Progressing`, `Degraded`, `Suspended`, `Missing`. Health is separate from sync: an app can be Synced but Degraded because the pods crash.

```yaml
apiVersion: argoproj.io/v1alpha1
kind: Application
metadata:
  name: shop
  namespace: argocd            # Applications live in Argo CD's own namespace
spec:
  project: default
  source:
    repoURL: https://github.com/acme/config-repo.git
    targetRevision: main       # branch, tag or commit
    path: apps/shop/overlays/production
  destination:
    server: https://kubernetes.default.svc   # the cluster Argo CD runs in
    namespace: shop
  syncPolicy:
    automated:
      prune: true              # delete resources removed from Git
      selfHeal: true           # revert manual changes in the cluster
    syncOptions:
      - CreateNamespace=true
```

### How sync works

A **sync** is the act of applying the Git state to the cluster. Argo CD's repo server renders manifests (running Helm or Kustomize as needed), the application controller compares them with live objects, and sync applies the differences.

- **Manual sync** (the default): Argo CD shows `OutOfSync` and waits for you to click **Sync** or run `argocd app sync`. Good for production at first.
- **Automated sync**: `syncPolicy.automated` syncs whenever Git changes. Two extra switches matter: **`prune`** (delete things you removed from Git, off by default for safety) and **`selfHeal`** (revert manual cluster edits, off by default).
- **Polling and webhooks**: Argo CD checks the repository about every 3 minutes by default; a Git webhook makes it near-instant.
- **Sync waves and hooks**: annotate resources with `argocd.argoproj.io/sync-wave: "1"` to order them (CRDs before the resources using them), and use hooks like `PreSync` for database migration Jobs.
- **Rollback**: with automated sync enabled, you roll back by reverting the Git commit; `argocd app rollback` only works while auto-sync is disabled.

```mermaid
stateDiagram-v2
  [*] --> OutOfSync: Git changed or live drifted
  OutOfSync --> Syncing: manual or automated sync
  Syncing --> Synced: manifests applied
  Synced --> OutOfSync: new commit or manual edit
  Synced --> [*]
```

### Drift detection and self-healing

**Drift** is any difference between what Git says and what the cluster has, typically from `kubectl edit` during an incident. Argo CD detects it continuously, shows a diff in the UI (`OutOfSync`), and with `selfHeal: true` reverts it within seconds. The cultural rule that follows: **change Git, not the cluster**. Some fields are legitimately changed by other controllers (for example `replicas` managed by an HPA), so use `ignoreDifferences` to tell Argo CD to ignore them.

### App of apps and ApplicationSets

One Application per service does not scale to dozens of services and clusters. Two patterns help:

- **App of apps**: a root Application whose source directory contains *other Application manifests*. Syncing the root creates all the child apps. It is the standard way to **bootstrap** a cluster: install Argo CD, apply one root Application, and everything else appears from Git.
- **ApplicationSet**: a controller that generates Applications from a template plus **generators** (a list, a Git directory tree, a set of registered clusters, a pull request list). One ApplicationSet can stamp out `shop-staging` and `shop-production`, or deploy the same addon to every cluster.

```mermaid
flowchart TB
  R["root Application"] --> A["Application: ingress"]
  R --> B["Application: monitoring"]
  R --> C["Application: shop"]
  C --> D["Deployment, Service, Ingress"]
```

### Promotion between environments

**Promotion** means moving a tested version from `dev` to `staging` to `production`. In GitOps a promotion is a Git change. Common approaches:

- **Folder per environment** (`overlays/staging`, `overlays/production`) on one branch. Promote by copying the image tag from one folder to the next in a pull request. Simple, visible, and the most widely used.
- **Branch per environment**. Promote by merging. Familiar, but branches drift apart and conflicts are painful, so most guidance now prefers folders.
- **Automation**: **Argo CD Image Updater** or **Flux image automation** watch a registry and commit new tags; tools like **Kargo** (from the Argo CD authors) model promotion pipelines with stages and verification.

Pair promotion with **PR approvals** on the production folder; that review is your change-approval gate.

### Flux, the other main tool

**Flux** (v2, with GA `v1` APIs since 2.x) is a set of small Kubernetes controllers called the **GitOps Toolkit**. Where Argo CD is one application with a UI, Flux is modular and CLI and YAML first.

| Flux object | Role |
| --- | --- |
| `GitRepository` / `OCIRepository` | Where to fetch config from (source-controller) |
| `Kustomization` | Apply a path from a source, with `prune` and health checks (kustomize-controller) |
| `HelmRelease` | Install and upgrade a Helm chart declaratively (helm-controller) |
| `ImageRepository`, `ImagePolicy`, `ImageUpdateAutomation` | Detect new images and commit tag bumps |
| Notification controller | Send alerts to Slack and others, receive webhooks |

`flux bootstrap github` installs the controllers and commits their own manifests to your repository, so even Flux is managed by GitOps.

**Choosing:** Argo CD is popular for its UI, multi-cluster view, SSO and RBAC, and ApplicationSets. Flux is popular for its lightweight composable design and strong Helm and OCI support. Both do pull-based reconciliation, drift correction and Helm/Kustomize; teams are productive with either.

### Secrets in GitOps

You cannot commit plaintext secrets to Git. Standard answers: **Sealed Secrets** (encrypt with a cluster public key; only the cluster can decrypt), **SOPS** with age or a cloud KMS (Flux has native support), or the **External Secrets Operator** that syncs secrets from Vault or a cloud secret manager so Git only holds a reference.

## Example

Requirements: Docker, `kind`, `kubectl` and the `argocd` CLI. The first example uses the public `argocd-example-apps` repository, so you do not need your own Git hosting yet. Exact pod counts and timings will vary.

### 1. Install Argo CD on a local cluster and open the UI

```bash
kind create cluster --name gitops             # throwaway local Kubernetes cluster
kubectl create namespace argocd
# Official install manifest from the stable branch
kubectl apply -n argocd --server-side \
  -f https://raw.githubusercontent.com/argoproj/argo-cd/stable/manifests/install.yaml
kubectl -n argocd rollout status deploy/argocd-server   # wait until ready

# initial admin password is generated into a Secret
kubectl -n argocd get secret argocd-initial-admin-secret \
  -o jsonpath='{.data.password}' | base64 -d; echo

kubectl -n argocd port-forward svc/argocd-server 8080:443 &   # UI at https://localhost:8080
```

Expected output: `deployment "argocd-server" successfully rolled out`, then a random password string. Log in at `https://localhost:8080` as `admin` (accept the self-signed certificate warning).

### 2. Create an Application and watch drift being healed

```yaml
# guestbook-app.yaml
apiVersion: argoproj.io/v1alpha1
kind: Application
metadata:
  name: guestbook
  namespace: argocd
spec:
  project: default
  source:
    repoURL: https://github.com/argoproj/argocd-example-apps.git
    targetRevision: HEAD
    path: guestbook                  # a directory of plain YAML in that repo
  destination:
    server: https://kubernetes.default.svc
    namespace: guestbook
  syncPolicy:
    automated:
      prune: true
      selfHeal: true                 # revert manual edits
    syncOptions:
      - CreateNamespace=true
```

```bash
kubectl apply -f guestbook-app.yaml
argocd login localhost:8080 --username admin --insecure   # paste the password when asked
argocd app get guestbook                                  # shows Sync Status and Health Status

# Create drift: scale the Deployment by hand
kubectl -n guestbook scale deploy/guestbook-ui --replicas=5
sleep 10
kubectl -n guestbook get deploy guestbook-ui
```

Expected output: `argocd app get` ends with `Sync Status: Synced` and `Health Status: Healthy`. After the manual scale, the UI briefly shows `OutOfSync`, then self-heal runs and the last command shows `guestbook-ui   1/1   1   1` again: Git said one replica, so the controller put it back. Turn `selfHeal` off and the 5 replicas would stay and the app would remain `OutOfSync`.

### 3. App of apps with a promotion folder layout

Create a config repository (any Git host) shaped like this, and push it:

```text
config-repo/
  bootstrap/
    root.yaml              # the only thing you apply by hand
  apps/
    guestbook-staging.yaml     # Application manifests
    guestbook-production.yaml
  envs/
    staging/kustomization.yaml
    production/kustomization.yaml
```

```yaml
# bootstrap/root.yaml - the root Application, watches the apps/ folder
apiVersion: argoproj.io/v1alpha1
kind: Application
metadata:
  name: root
  namespace: argocd
spec:
  project: default
  source:
    repoURL: https://github.com/acme/config-repo.git   # replace with your repo
    targetRevision: main
    path: apps                                          # contains child Application YAMLs
  destination:
    server: https://kubernetes.default.svc
    namespace: argocd                                   # children are created in argocd namespace
  syncPolicy:
    automated: { prune: true, selfHeal: true }
```

```yaml
# envs/production/kustomization.yaml - promotion = bump this tag in a PR
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization
resources:
  - ../../base
images:
  - name: ghcr.io/acme/shop
    newTag: "1.4.0"            # staging runs 1.5.0; promote by changing this to 1.5.0
```

```bash
kubectl apply -f bootstrap/root.yaml
argocd app list
```

Expected output: a table listing `root`, `guestbook-staging` and `guestbook-production`, all `Synced`, even though you applied only the root. To promote, open a PR changing `newTag` in `envs/production/kustomization.yaml` from `1.4.0` to `1.5.0`; after review and merge, Argo CD shows `OutOfSync` for production and rolls the new image out. To roll back, `git revert` that commit.

## Pitfalls

- **Treating the cluster as the source of truth.** If people keep running `kubectl edit`, Git and reality diverge. Turn on `selfHeal`, restrict write RBAC for humans in production, and make "open a PR" the only path.
- **Committing secrets in plain text.** A private repository is not a secret store. Use Sealed Secrets, SOPS or the External Secrets Operator.
- **`prune: true` with a wrong path or source.** Pointing an app at an empty or mistaken directory deletes everything it previously managed. Review diffs on first sync, use `argocd app diff`, and protect critical resources with the annotation `argocd.argoproj.io/sync-options: Prune=false`.
- **Fighting other controllers.** An HPA changes `replicas`, an operator injects fields, and Argo CD keeps reverting them in a loop. Remove `replicas` from the manifest or add `ignoreDifferences`.
- **Using the `default` project for everything.** It permits any repo, cluster and namespace. Create `AppProject`s that restrict sources and destinations per team.
- **Branch-per-environment sprawl.** Long-lived environment branches diverge and make promotions error-prone. Prefer one branch with folders or overlays.
- **Mixing up Synced and Healthy.** `Synced` only means the objects match Git. A crash-looping pod still shows `Synced`, so check Health and alert on `Degraded`.

> **Note:** GitOps does not replace CI. CI still builds, tests and publishes the image; GitOps handles delivering the declared state. Keep the two connected by having CI commit the new image tag to the config repository (or let an image-update tool do it), never by giving CI cluster-admin credentials.

## Revision questions

<details>
<summary>What are the four OpenGitOps principles?</summary>

The desired state is declarative, versioned and immutable (stored in Git), pulled automatically by software agents, and continuously reconciled against the actual state. Together they mean the repository defines the truth and an agent keeps the system matching it.

</details>

<details>
<summary>Why is the pull model considered more secure than push-based deployment from CI?</summary>

In the pull model the controller runs inside the cluster and only needs read access to Git, so no cluster credentials are stored in CI or exposed outside. In the push model the CI system must hold powerful credentials for every cluster, making it a high-value target. Pull also continuously corrects drift instead of only acting at pipeline time.

</details>

<details>
<summary>What do `prune` and `selfHeal` do in an Argo CD automated sync policy?</summary>

`prune: true` deletes cluster resources that no longer exist in Git. `selfHeal: true` reverts changes made directly in the cluster so the live state returns to what Git declares. Both are off by default because they can delete or overwrite things unexpectedly.

</details>

<details>
<summary>What is the app-of-apps pattern and what problem does it solve?</summary>

A root Argo CD Application points at a directory that contains other Application manifests, so syncing the root creates all the child apps. It solves bootstrapping and managing many applications: you apply one manifest by hand and everything else is created and maintained from Git. ApplicationSets are the template-driven alternative for generating many similar Applications.

</details>

<details>
<summary>How do you promote a release from staging to production in GitOps?</summary>

You change Git: for example update the image tag in the production overlay folder, via a pull request that others review. Once merged, the controller sees the new desired state and rolls it out. Rollback is `git revert` of that commit. Image update tools or Kargo can automate the commits for lower environments.

</details>

<details>
<summary>An app shows Synced but users see errors. What is going on?</summary>

Sync status and health status are separate. Synced means the live objects match Git, not that the workload works. The pods may be crash-looping, so the app's health would be `Degraded` or `Progressing`. Check the health status, pod logs and events, and alert on health, not just sync.

</details>

## Related

- [[ci-cd-pipelines]] for the CI half that builds and publishes what GitOps deploys
- [[github-actions]] for a CI system that can commit image tags to the config repository
- [[helm]] for the packaging format Argo CD and Flux commonly render
- [[kubernetes-basics]] for the Deployments and Services these controllers manage
- [[deployment-strategies]] for canary and blue-green rollouts (Argo Rollouts, Flagger)
- [[security-devsecops]] for secrets management and supply-chain controls
- [[infrastructure-as-code]] for the same declarative idea applied to cloud resources
