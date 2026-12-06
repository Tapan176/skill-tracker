---
title: "Helm and packaging"
summary: "Helm is the package manager for Kubernetes: charts bundle templated YAML, values customise it per environment, and releases give you versioned installs, upgrades and rollbacks."
parent: kubernetes-basics
order: 20
level: advanced
tags: [kubernetes]
updated: 2026-12-06
sources:
  - https://helm.sh/docs/
  - https://helm.sh/docs/intro/using_helm/
  - https://helm.sh/docs/topics/charts/
  - https://helm.sh/docs/chart_template_guide/
  - https://helm.sh/docs/topics/registries/
  - https://helm.sh/docs/chart_best_practices/
  - https://artifacthub.io/
---

## TL;DR

**Helm** packages Kubernetes YAML into a **chart**: a folder of templates plus a `values.yaml` file of defaults. You install a chart into a cluster with your own values (`helm install shop ./chart -f prod.yaml`), and Helm renders the templates into plain manifests, applies them, and records the result as a numbered **release revision**. That lets you upgrade, see history, and roll back a whole application with one command. Charts are shared through repositories and OCI registries, browsable on Artifact Hub.

## Core idea

### The problem Helm solves

In [[kubernetes-basics]] you wrote a Deployment, a Service, a ConfigMap and so on by hand. A real app quickly grows to ten or more files, and you need slightly different copies for dev, staging and production (different replica counts, image tags, hostnames, resource limits). Copy-pasting YAML per environment leads to drift and mistakes. Installing third-party software (a database, a monitoring stack, an ingress controller) by applying someone else's hundreds of lines of YAML is worse still: how do you upgrade it later, or remove all of it cleanly?

Helm answers three needs:

1. **Templating**: write the YAML once with placeholders, fill them from values.
2. **Packaging and sharing**: bundle everything an app needs into one versioned artifact.
3. **Release management**: track what was installed, upgrade it, roll it back, uninstall it completely.

### Key terms

- **Chart**: a package. A folder (or `.tgz` archive) containing `Chart.yaml`, `values.yaml`, a `templates/` folder, and optionally `charts/` for dependencies.
- **Values**: the configuration inputs to a chart. Defaults live in `values.yaml`; you override them with `-f my-values.yaml` or `--set key=value`.
- **Template**: a Kubernetes YAML file containing **Go template** expressions in `{{ }}`, such as `{{ .Values.replicaCount }}`.
- **Release**: one installation of a chart in a cluster, with a name you choose (`shop`). The same chart can be installed many times as different releases.
- **Revision**: every install, upgrade or rollback creates a new numbered revision of a release. Helm stores each revision as a Secret in the release's namespace.
- **Repository**: a place charts are published. Classic HTTP repos have an `index.yaml`; modern ones are **OCI registries** (the same registries that store container images, such as GHCR, Docker Hub, ECR), addressed as `oci://...`.
- **Artifact Hub**: a website for searching public charts.

### Chart structure

```mermaid
flowchart TB
  CH["mychart/"] --> CY["Chart.yaml: name, version, appVersion"]
  CH --> VY["values.yaml: defaults"]
  CH --> TP["templates/"]
  CH --> SUB["charts/: dependencies"]
  TP --> D["deployment.yaml"]
  TP --> S["service.yaml"]
  TP --> H["_helpers.tpl: named snippets"]
  TP --> N["NOTES.txt: post-install message"]
```

`Chart.yaml` has two different versions that beginners often confuse:

| Field | Meaning | Example |
| --- | --- | --- |
| `version` | The chart's own version (SemVer). Bump it whenever the chart changes. | `1.4.0` |
| `appVersion` | The version of the application packaged inside. Informational. | `"2.7.1"` |
| `apiVersion` | Chart format. `v2` for Helm 3 and Helm 4 charts. | `v2` |

### How rendering and install work

```mermaid
sequenceDiagram
  participant U as You
  participant H as helm CLI
  participant K as Kubernetes API
  U->>H: helm upgrade --install shop ./chart -f prod.yaml
  H->>H: merge defaults, then -f files, then --set
  H->>H: render templates into manifests
  H->>K: apply manifests
  H->>K: store release revision as a Secret
  K-->>H: objects created or updated
  H-->>U: STATUS deployed, REVISION 3
```

Values are merged with a clear precedence: chart defaults, then parent chart values for subcharts, then each `-f` file in order, then `--set` flags (last one wins).

Helm itself runs entirely on the client: there is no server component in the cluster (Helm 2 had one called Tiller, removed in Helm 3).

### Template language basics

Templates use Go's `text/template` plus the **Sprig** function library and a few Helm extras:

| Expression | Meaning |
| --- | --- |
| `{{ .Values.image.tag }}` | Read a value |
| `{{ .Release.Name }}`, `{{ .Release.Namespace }}` | Built-in release info |
| `{{ .Chart.AppVersion }}` | From Chart.yaml |
| `{{ .Values.x \| default "y" }}` | Pipeline into a function |
| `{{ .Values.name \| quote }}` | Wrap in quotes, safe for YAML |
| `{{- if .Values.ingress.enabled }} ... {{- end }}` | Conditional; `-` trims whitespace |
| `{{- range .Values.env }} ... {{- end }}` | Loop |
| `{{ include "mychart.labels" . \| nindent 4 }}` | Insert a named template, indented |
| `{{ required "msg" .Values.host }}` | Fail rendering if missing |
| `{{ toYaml .Values.resources \| nindent 12 }}` | Dump a whole block of values |

Most chart bugs are indentation bugs, so `nindent` and `toYaml` are your best friends.

### Helm 3 vs Helm 4

**Helm 4** was released in November 2025, the first major version in six years. Everyday commands (`install`, `upgrade`, `rollback`, `template`, `uninstall`) and `apiVersion: v2` charts work the same, so everything on this page applies to both. Notable changes include using Kubernetes **server-side apply** for new releases, a new WebAssembly-based plugin system, improved resource-readiness waiting, and some renamed flags (for example `--atomic` became `--rollback-on-failure`). Helm 3 receives security fixes for a limited period after the Helm 4 release, so new setups should use Helm 4.

### Alternatives and companions

- **Kustomize** (built into `kubectl apply -k`) patches plain YAML with overlays instead of templating. Simpler for your own apps, less suited to distributing software. Many teams use Helm for third-party charts and Kustomize for in-house apps.
- **GitOps tools** such as **Argo CD** and **Flux** can render and apply Helm charts from Git automatically, so the cluster always matches the repo.
- **Helmfile** declares many releases in one file.

## Explained simply

Think of a chart as a **cake recipe with blanks**: "bake a cake with ___ layers and ___ flavour icing". The `values.yaml` file is the recipe's suggested defaults (2 layers, vanilla). When you order a cake for a party you hand the baker a card with your choices (`-f party.yaml`: 3 layers, chocolate). The baker fills in the blanks (rendering) and bakes it (applying to the cluster).

The bakery keeps a **logbook**: "Order 'shop', version 1: 2 layers vanilla. Version 2: 3 layers chocolate." That logbook is the release history. If the chocolate turns out wrong, you say "go back to version 1" (`helm rollback shop 1`) and the bakery remakes exactly that cake. If you cancel the order (`helm uninstall`), the bakery knows every item it delivered and collects them all.

## Example

Requirements: Helm 3.15+ or Helm 4, and a local cluster (kind or minikube). Output is trimmed.

### 1. Install a public chart from an OCI registry

`podinfo` is a small demo web app whose chart is published to GitHub Container Registry.

```bash
kubectl create namespace demo
helm show values oci://ghcr.io/stefanprodan/charts/podinfo | head -5   # inspect defaults

helm install hello oci://ghcr.io/stefanprodan/charts/podinfo \
  --namespace demo \
  --set replicaCount=2          # override one value
helm list -n demo
kubectl -n demo get pods
```

Expected output:

```text
# Default values for podinfo.
replicaCount: 1
logLevel: info
...
Pulled: ghcr.io/stefanprodan/charts/podinfo:6.x.x
NAME: hello
NAMESPACE: demo
STATUS: deployed
REVISION: 1
NAME    NAMESPACE  REVISION  STATUS    CHART          APP VERSION
hello   demo       1         deployed  podinfo-6.x.x  6.x.x
NAME                             READY   STATUS    RESTARTS
hello-podinfo-6d4b9c8f7b-2kxlm   1/1     Running   0
hello-podinfo-6d4b9c8f7b-q8w5t   1/1     Running   0
```

(The exact chart version depends on when you run it; pin one with `--version` in real use.)

### 2. Create your own chart and render it locally

```bash
helm create webapp            # scaffold a working example chart
ls webapp webapp/templates
```

Edit these existing keys in `webapp/values.yaml` (leave the rest of the scaffold's values alone, other templates use them) and add two new ones, `env` and `features`:

```yaml
# webapp/values.yaml (only the lines we change or add)
replicaCount: 2
image:
  repository: nginx
  tag: "1.27"                 # the scaffold defaults to .Chart.AppVersion
service:
  type: ClusterIP
  port: 80
env: ""                      # new: must be set per environment
features: {}                 # new: map of feature flags
```

Add a ConfigMap template that uses a loop and a required value:

```yaml
# webapp/templates/configmap.yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: {{ include "webapp.fullname" . }}-config   # named template from _helpers.tpl
  labels:
    {{- include "webapp.labels" . | nindent 4 }}
data:
  ENVIRONMENT: {{ required "env is required" .Values.env | quote }}
  {{- range $key, $value := .Values.features }}
  FEATURE_{{ $key | upper }}: {{ $value | quote }}
  {{- end }}
```

```bash
helm lint webapp --set env=dev                  # static checks
helm template shop webapp --set env=dev \
  --set features.search=true \
  --show-only templates/configmap.yaml          # render one file, no cluster needed
helm template shop webapp                       # forget env on purpose
```

Expected output:

```text
==> Linting webapp
[INFO] Chart.yaml: icon is recommended

1 chart(s) linted, 0 chart(s) failed
---
# Source: webapp/templates/configmap.yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: shop-webapp-config
  labels:
    helm.sh/chart: webapp-0.1.0
    app.kubernetes.io/name: webapp
    app.kubernetes.io/instance: shop
    app.kubernetes.io/version: "1.16.0"
    app.kubernetes.io/managed-by: Helm
data:
  ENVIRONMENT: "dev"
  FEATURE_SEARCH: "true"
Error: execution error at (webapp/templates/configmap.yaml:9:19): env is required
```

`helm template` is the fastest feedback loop: you see the exact YAML before anything touches the cluster.

### 3. Environments, upgrades and rollback

Keep one values file per environment in Git:

```yaml
# values-prod.yaml
env: prod
replicaCount: 3
image:
  tag: "1.27"
resources:
  requests: { cpu: 100m, memory: 128Mi }
  limits: { memory: 256Mi }
features:
  search: true
```

```bash
# upgrade --install = install if missing, upgrade otherwise (idempotent, CI-friendly)
helm upgrade --install shop ./webapp -n demo -f values-prod.yaml --wait

# Ship a broken image tag
helm upgrade shop ./webapp -n demo -f values-prod.yaml \
  --set image.tag=does-not-exist --wait --timeout 60s

helm history shop -n demo
helm rollback shop 1 -n demo --wait
helm history shop -n demo
helm get values shop -n demo          # what values revision 3 is using
```

Expected output:

```text
Release "shop" does not exist. Installing it now.
STATUS: deployed
REVISION: 1
Error: UPGRADE FAILED: context deadline exceeded
REVISION  STATUS    CHART         APP VERSION  DESCRIPTION
1         deployed  webapp-0.1.0  1.16.0       Install complete
2         failed    webapp-0.1.0  1.16.0       Upgrade "shop" failed: context deadline exceeded
Rollback was a success! Happy Helming!
REVISION  STATUS      CHART         APP VERSION  DESCRIPTION
1         superseded  webapp-0.1.0  1.16.0       Install complete
2         failed      webapp-0.1.0  1.16.0       Upgrade "shop" failed: context deadline exceeded
3         deployed    webapp-0.1.0  1.16.0       Rollback to 1
USER-SUPPLIED VALUES:
env: prod
features:
  search: true
...
```

A rollback is itself a new revision (3) that copies revision 1. In CI you would add `--atomic` (Helm 3) or `--rollback-on-failure` (Helm 4) so a failed upgrade rolls back automatically. Finally `helm uninstall shop -n demo` and `helm uninstall hello -n demo` remove every object the releases created.

To publish your chart: `helm package webapp` produces `webapp-0.1.0.tgz`, and `helm push webapp-0.1.0.tgz oci://ghcr.io/<your-user>/charts` uploads it after `helm registry login`.

## Pitfalls

- **Forgetting to bump `version` in Chart.yaml.** Registries and tools treat the same version as the same content, so changes may be ignored or rejected. Bump the chart version on every change, following SemVer.
- **Indentation errors in templates.** Hand-indented blocks produce invalid YAML or values nested in the wrong place. Use `toYaml ... | nindent N`, and always check with `helm template` and `helm lint`.
- **Secrets in values files in Git.** Values are stored in plain text in the release Secret and in your repo. Keep secrets out of values: reference existing Kubernetes Secrets, or use External Secrets Operator or sealed or SOPS-encrypted files (see [[security-devsecops]]).
- **Unpinned chart versions.** `helm install x repo/chart` without `--version` takes whatever is latest, so two environments may run different charts. Pin versions in CI and in GitOps manifests.
- **Hand-editing resources a release owns.** `kubectl edit` changes get overwritten (or cause conflicts with server-side apply) on the next upgrade. Change the values and upgrade instead.
- **Overusing `--set`.** Long `--set` chains in scripts are hard to review and easy to typo (and strings like `1.10` become numbers). Prefer committed values files; use `--set-string` when you must force a string.
- **Treating `--wait` as optional in pipelines.** Without it, Helm reports success as soon as manifests are accepted, even if Pods then crash. Use `--wait` with a timeout so the pipeline fails when the rollout fails.

> **Note:** Render before you apply. `helm template` (or `helm upgrade --dry-run=server`) shows exactly what will be sent to the cluster, and it catches most chart mistakes in seconds.

## Revision questions

<details>
<summary>What is the difference between a chart, a release and a revision?</summary>

A chart is the package (templates plus default values). A release is one named installation of a chart in a cluster. A revision is a numbered version of that release, created by every install, upgrade or rollback.

</details>

<details>
<summary>In what order are values merged, and which wins?</summary>

Chart `values.yaml` defaults first, then each `-f` file in the order given, then `--set` flags. Later sources override earlier ones, so `--set` wins.

</details>

<details>
<summary>What is the difference between `version` and `appVersion` in Chart.yaml?</summary>

`version` is the SemVer version of the chart itself and must change whenever the chart changes. `appVersion` describes the version of the application inside and is informational (often used as the default image tag).

</details>

<details>
<summary>What would happen if you ran `helm rollback shop 1` after revisions 2 and 3?</summary>

Helm re-applies the manifests and values stored for revision 1 and records them as a new revision 4. Revisions 2 and 3 remain in history, so you could roll forward again.

</details>

<details>
<summary>When would you choose Kustomize instead of Helm?</summary>

For your own applications where you only need small per-environment differences, Kustomize's patch-based overlays on plain YAML are simpler and need no templating. Helm is better for distributing reusable, configurable packages and for release history and rollback.

</details>

<details>
<summary>Practical: render only the Service from the `webapp` chart with type NodePort.</summary>

```bash
helm template shop ./webapp --set env=dev \
  --set service.type=NodePort \
  --show-only templates/service.yaml
```

The output should contain `type: NodePort`.

</details>

## Related

- [[kubernetes-basics]]
- [[kubernetes-networking-storage]]
- [[ci-cd-pipelines]]
- [[deployment-strategies]]
- [[infrastructure-as-code]]
