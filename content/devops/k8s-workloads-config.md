---
title: "Kubernetes workloads and configuration"
summary: "Run and configure apps on Kubernetes: Deployments, ReplicaSets, StatefulSets, DaemonSets, Jobs and CronJobs, ConfigMaps, Secrets, health probes, resource requests and limits, and HPA autoscaling."
parent: kubernetes-basics
order: 5
level: beginner
tags: [devops, kubernetes, workloads]
updated: 2026-12-09
sources:
  - https://kubernetes.io/docs/concepts/workloads/
  - https://kubernetes.io/docs/concepts/configuration/configmap/
  - https://kubernetes.io/docs/concepts/configuration/secret/
  - https://kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/
  - https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/
  - https://kubernetes.io/docs/tasks/run-application/horizontal-pod-autoscale/
---

## TL;DR

You almost never create a bare **Pod** in Kubernetes. You declare a **workload** controller that creates Pods for you and keeps them alive: a **Deployment** for stateless apps, a **StatefulSet** for apps needing stable identity and storage, a **DaemonSet** for one Pod per node, and a **Job** or **CronJob** for run-to-completion tasks. You feed them settings with **ConfigMaps** and **Secrets**, tell Kubernetes whether they are healthy with **probes**, bound their resource use with **requests and limits**, and let the **HPA** add or remove replicas under load.

## Explained simply

### The problem, before any jargon

A container is just a running program. If it crashes, or the machine under it dies, nothing brings it back on its own. If you need three copies for traffic, someone must start three and keep counting. If you ship a new version, someone must swap old copies for new ones without a moment where nobody answers. And the program needs settings (a greeting, a database password) that differ between test and production.

Kubernetes solves this with one trick: you write down what you want ("three copies of this image, with these settings"), and a background loop keeps checking reality against your note and fixing any difference. This topic covers the main kinds of note you can write.

### The picture to keep in your head

Picture a cafe run by a manager who never sleeps.

- **A barista on shift is a Pod.** A **Pod** is the smallest unit Kubernetes runs: one or more containers sharing a network address. A Pod on its own is not replaced if it dies.
- **The manager's standing instruction is the desired state.** You declare it in a YAML file. A **controller** is the part of the manager that keeps comparing the instruction to what is happening and fixes gaps.
- **"Always three baristas on shift" is a Deployment.** A **Deployment** is the usual controller for **stateless** apps (apps that keep no data of their own, like a web API). It works through a **ReplicaSet**, the roster that keeps exactly N identical Pods running.
- **Named bank tellers are a StatefulSet.** A **StatefulSet** gives each Pod a fixed name (`db-0`, `db-1`) and its own disk that follows it. Used for databases and similar.
- **"One guard at every entrance" is a DaemonSet.** A **DaemonSet** runs one Pod on every **node** (machine in the cluster), for things like log shippers.
- **A one-off errand is a Job; a nightly stock count is a CronJob.** A **Job** runs Pods until the task finishes. A **CronJob** creates Jobs on a schedule.
- **The notice board is a ConfigMap; the drawer with the safe code is a Secret.** A **ConfigMap** holds ordinary settings; a **Secret** holds passwords and tokens. The drawer's lock is weak by default: Secrets are only **base64-encoded** (a reversible text format), not encrypted.
- **The manager's three questions are probes.** "Finished setting up?" is the **startup probe**. "Can you take a customer now?" is the **readiness probe**: if not, you are taken off the counter but not replaced. "Are you conscious?" is the **liveness probe**: if not, you are replaced (the container is restarted).
- **"At least one table, never more than three" is requests and limits.** A **request** is what is reserved for the Pod; a **limit** is the most it may use.
- **Calling in extra staff when the queue grows is the HPA.** The **HorizontalPodAutoscaler** adds or removes Pods based on load.

### Step by step: a rolling update, then autoscaling

Take a Deployment `web` with `replicas: 3`, running `nginx:1.27`, with `maxSurge: 1` (at most one extra Pod during an update) and `maxUnavailable: 0` (never fewer than 3 ready). You run `kubectl set image deploy/web web=nginx:1.28`.

| Step | Old ReplicaSet (1.27) | New ReplicaSet (1.28) | Total Pods |
| --- | --- | --- | --- |
| Start | 3 ready | 0 | 3 |
| 1. Surge one new Pod | 3 ready | 1 starting | 4 |
| 2. New Pod passes readiness, remove one old | 2 | 1 ready | 3 |
| 3. Surge again | 2 | 2 (1 starting) | 4 |
| 4. Ready, remove one old | 1 | 2 ready | 3 |
| 5. Surge again | 1 | 3 (1 starting) | 4 |
| 6. Ready, remove last old | 0 | 3 ready | 3 |

At no point are fewer than 3 Pods ready, and the readiness probe decides when each new Pod counts. The old ReplicaSet is kept, scaled to 0, so `kubectl rollout undo` can switch back instantly.

Now autoscaling. The HPA uses one formula:

```text
desiredReplicas = ceil( currentReplicas * currentMetric / targetMetric )
```

1. Say 4 replicas average 90% CPU and the target is 60%. That gives 4 x 90 / 60 = 6, so the HPA sets 6 replicas.
2. CPU percent is measured against the **request**. With a request of `100m` (100 millicores, a tenth of a core), a Pod using 180m is at 180%.
3. With 2 replicas at 180% and a target of 50%: 2 x 180 / 50 = 7.2, rounded up to 8. If the HPA has `maxReplicas: 6`, it stops at 6.
4. When load drops, it scales down only after a 5-minute stabilization window, so a brief dip does not cause flapping.

### Why config lives outside the image

You build one image and run it everywhere; only the settings change. ConfigMaps and Secrets reach the container as environment variables or as mounted files. The catch: environment variables are read once, when the Pod starts. Editing the ConfigMap later does not change a running Pod; you restart the Deployment (`kubectl rollout restart`). Mounted files do refresh, after about a minute.

### Why the three probes must stay separate

The readiness probe can check whether the app's database is reachable, because failing it only takes the Pod out of traffic. The liveness probe must check only the process itself. If liveness checked the database and the database went down, every Pod would be restarted at once, turning one outage into two. The startup probe exists so slow starters (a Java app warming a cache) are not killed by liveness before they finish booting.

### What happens when a Pod uses too much

CPU and memory behave differently. A container over its CPU limit is **throttled**: slowed down, not killed. A container over its memory limit is **OOMKilled** (out of memory, exit code 137) and restarted. Memory is written in bytes (`64Mi`), CPU in cores (`500m` is half a core). Pods with no requests at all are the first to be evicted when a node runs short.

### How to spot it

- You need a web API or worker that scales freely: Deployment.
- Each replica needs its own name and disk (a database, Kafka): StatefulSet.
- Something must run on every machine: DaemonSet.
- A migration or batch script that should finish: Job. The same on a timer: CronJob.
- Pods show `OOMKilled` or exit code 137: the memory limit is too low or the app leaks.
- `kubectl get hpa` shows `<unknown>` targets: metrics-server is missing or the container has no CPU request.
- Errors spike during every deploy: there is probably no readiness probe.
- Your HPA keeps resetting to 3 after each deploy: remove `replicas` from the manifest so the HPA owns it.

## Core idea

An overview of clusters, Pods and Services is in [[kubernetes-basics]]. This page goes one level deeper into the objects you use every day. All of them follow the same pattern: you declare **desired state** in YAML, and a **controller** loop keeps comparing it to reality and fixing differences.

### Pods and why we use controllers

A **Pod** is the smallest deployable unit: one or more containers sharing a network namespace and volumes. A bare Pod that dies (node failure, eviction) is gone for good. Controllers add the missing behaviour: replacement, scaling, rolling updates.

```mermaid
flowchart TB
  D["Deployment"] --> RS["ReplicaSet (current)"]
  D -.-> RS0["ReplicaSet (old, scaled to 0)"]
  RS --> P1["Pod"]
  RS --> P2["Pod"]
  RS --> P3["Pod"]
```

### Deployment and ReplicaSet

A **ReplicaSet** keeps N identical Pods running: if one disappears, it creates another. You rarely write one directly because a **Deployment** manages ReplicaSets for you and adds **rolling updates** and **rollbacks**.

When you change the Pod template (for example a new image tag), the Deployment creates a new ReplicaSet and gradually scales it up while scaling the old one down. Two settings control the pace:

- `maxSurge`: how many extra Pods may exist during the update (default 25%).
- `maxUnavailable`: how many may be missing (default 25%).

The old ReplicaSet is kept (scaled to zero) so `kubectl rollout undo` can switch back instantly. `revisionHistoryLimit` (default 10) sets how many are retained.

Deployment strategies are covered further in [[deployment-strategies]].

### StatefulSet

A **StatefulSet** is for apps where each replica is unique: databases, Kafka, etcd. It gives:

- **Stable names**: `db-0`, `db-1`, `db-2` (not random suffixes), and they keep the same name after restarts.
- **Stable network identity** through a **headless Service** (`clusterIP: None`), which gives each Pod its own DNS name like `db-0.db.default.svc`.
- **Stable storage**: `volumeClaimTemplates` create one PersistentVolumeClaim per Pod, and it follows the Pod when rescheduled (see [[kubernetes-networking-storage]]).
- **Ordered operations**: Pods start in order `0, 1, 2` and are updated in reverse by default (`podManagementPolicy: OrderedReady`; `Parallel` removes the ordering).

StatefulSets give you identity and storage, not database expertise. Replication, failover and backups still need you or an **operator**.

### DaemonSet

A **DaemonSet** runs one Pod on every node (or a selected subset with `nodeSelector` or tolerations). New nodes get a Pod automatically; removed nodes lose it. Typical uses: log shippers, monitoring agents like `node_exporter`, the CNI network plugin, storage drivers.

### Job and CronJob

A **Job** runs Pods until a given number complete successfully, retrying on failure up to `backoffLimit` (default 6). Use it for migrations, batch processing, one-off scripts. Useful fields: `completions`, `parallelism`, `ttlSecondsAfterFinished` (auto-cleanup), `restartPolicy` (must be `Never` or `OnFailure`).

A **CronJob** creates Jobs on a cron schedule: `"*/5 * * * *"` is every five minutes. Key fields: `concurrencyPolicy` (`Allow`, `Forbid`, `Replace`), `startingDeadlineSeconds`, `successfulJobsHistoryLimit`, and `timeZone` (stable since Kubernetes 1.27; default is the controller manager's zone).

| Need | Use |
| --- | --- |
| Stateless web or API, scale freely | Deployment |
| Stable identity or per-Pod disk | StatefulSet |
| One per node | DaemonSet |
| Run once to completion | Job |
| Run on a schedule | CronJob |

### ConfigMap and Secret

Keep configuration out of images so the same image runs in dev and prod.

A **ConfigMap** stores non-sensitive key-value data or whole files. A **Secret** has the same shape but is meant for sensitive data (passwords, tokens, TLS keys). Both can be consumed in three ways:

1. **Environment variables** (`env.valueFrom` or `envFrom`). Fixed at Pod start; changing the ConfigMap does not update a running Pod.
2. **Mounted as files** in a volume. Kubernetes refreshes mounted files eventually (about a minute), unless mounted with `subPath`, which never updates.
3. **Command-line arguments**, built from environment variables.

Secrets are **base64-encoded, not encrypted** in the API by default. Anyone who can read Secrets in the namespace can decode them. Harden them by enabling **encryption at rest** for etcd, restricting RBAC, and for real protection syncing from an external manager (External Secrets Operator, Vault, cloud secret stores, or the Secrets Store CSI driver). Do not commit Secret manifests to Git unencrypted (see [[gitops-argocd]] for Sealed Secrets and SOPS). Setting `immutable: true` on a ConfigMap or Secret blocks edits and reduces API server load.

### Health probes

Kubernetes cannot know your app is healthy by itself. **Probes** are checks run by the **kubelet** (the node agent):

| Probe | Question | On failure |
| --- | --- | --- |
| **Startup** | Has the app finished starting? | Keeps liveness and readiness off until it succeeds; kills the container if it never does |
| **Readiness** | Can it serve traffic right now? | Pod is removed from Service endpoints; **not** restarted |
| **Liveness** | Is it stuck or deadlocked? | Container is **restarted** |

Check mechanisms: `httpGet` (status 200-399), `tcpSocket`, `exec` (command exit 0) and `grpc`. Timing fields: `initialDelaySeconds`, `periodSeconds` (default 10), `timeoutSeconds` (default 1), `failureThreshold` (default 3), `successThreshold`.

Rules of thumb:

- **Readiness** should reflect whether the app and its essential dependencies can handle requests. Without it, rolling updates send traffic to Pods that are not ready.
- **Liveness** should be cheap and check only the process itself, never downstream dependencies, or a database outage will restart every Pod at once.
- **Startup** probes protect slow starters (JVM, big caches) so you do not have to set huge `initialDelaySeconds` on liveness.

```mermaid
stateDiagram-v2
  [*] --> Starting
  Starting --> NotReady: startup probe passes
  NotReady --> Ready: readiness passes
  Ready --> NotReady: readiness fails, removed from Service
  Ready --> Restarting: liveness fails
  Restarting --> Starting: container restarted
```

### Resource requests and limits

Each container can declare:

- **Request**: the amount the scheduler reserves. A Pod is only placed on a node with enough unreserved capacity.
- **Limit**: the maximum it may use.

CPU is measured in cores (`500m` = half a core); memory in bytes (`256Mi`). The behaviours differ:

- Over its **CPU limit**, a container is **throttled** (slowed down), not killed.
- Over its **memory limit**, a container is **OOMKilled** (exit code 137).
- The **QoS class** is derived: `Guaranteed` (requests equal limits for all containers), `Burstable` (some requests set), `BestEffort` (none set). Under node pressure BestEffort Pods are evicted first.

Always set memory requests and limits. For CPU, many teams set requests but omit limits to avoid needless throttling; this is a debated choice, so decide deliberately. A **LimitRange** gives defaults per namespace and a **ResourceQuota** caps a namespace's total.

### Autoscaling with the HPA

The **HorizontalPodAutoscaler** (API `autoscaling/v2`) adjusts a Deployment's replica count from observed metrics. The core formula:

```text
desiredReplicas = ceil( currentReplicas * currentMetricValue / targetMetricValue )
```

So 4 replicas at 90% average CPU with a target of 60% gives `ceil(4 * 90 / 60) = 6`. Requirements and details:

- It needs **metrics-server** installed for CPU and memory metrics (`kubectl top` uses the same).
- CPU utilisation is calculated as a percentage of the **request**, so Pods must have CPU requests or the HPA cannot compute it.
- It can also scale on custom or external metrics (queue length, requests per second) via an adapter such as Prometheus Adapter or **KEDA** (see [[prometheus-grafana]]).
- `behavior` configures scale-up and scale-down speed; scale-down has a default 5-minute stabilization window to prevent flapping.
- Do not manually set `spec.replicas` in the Deployment manifest if an HPA owns it, or every apply resets the count.

Other scalers: the **Vertical Pod Autoscaler** (adjusts requests) and the **Cluster Autoscaler** or **Karpenter** (add nodes when Pods are unschedulable).

## Example

Requirements: `kubectl` and a local cluster (kind or minikube) with metrics-server for example 3 (`minikube addons enable metrics-server`, or install the official manifest on kind). Outputs are trimmed.

### 1. A Deployment with config, probes, resources and a rolling update

```yaml
# web.yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: web-config
data:
  GREETING: "Hello from ConfigMap"      # non-sensitive setting
---
apiVersion: v1
kind: Secret
metadata:
  name: web-secret
type: Opaque
stringData:                             # stringData lets you write plain text; stored base64
  API_KEY: "s3cr3t-demo"
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
spec:
  replicas: 3
  selector:
    matchLabels: { app: web }           # must match the template labels below
  strategy:
    rollingUpdate: { maxSurge: 1, maxUnavailable: 0 }   # never drop below 3 ready Pods
  template:
    metadata:
      labels: { app: web }
    spec:
      containers:
        - name: web
          image: nginx:1.27
          ports: [{ containerPort: 80 }]
          envFrom:
            - configMapRef: { name: web-config }   # every key becomes an env var
          env:
            - name: API_KEY
              valueFrom:
                secretKeyRef: { name: web-secret, key: API_KEY }
          resources:
            requests: { cpu: 100m, memory: 64Mi }  # what the scheduler reserves
            limits: { memory: 128Mi }              # OOMKilled above this
          startupProbe:
            httpGet: { path: /, port: 80 }
            failureThreshold: 30                   # up to 30 x 2s = 60s to start
            periodSeconds: 2
          readinessProbe:
            httpGet: { path: /, port: 80 }
            periodSeconds: 5
          livenessProbe:
            httpGet: { path: /, port: 80 }
            periodSeconds: 10
```

```bash
kubectl apply -f web.yaml
kubectl rollout status deploy/web
kubectl get rs,pods -l app=web
kubectl exec deploy/web -- printenv GREETING API_KEY    # prove the config was injected
kubectl set image deploy/web web=nginx:1.28             # trigger a rolling update
kubectl rollout history deploy/web
kubectl rollout undo deploy/web                         # go back to nginx:1.27
```

Expected output: `deployment "web" successfully rolled out`; one ReplicaSet and three Pods `1/1 Running`; `printenv` prints `Hello from ConfigMap` and `s3cr3t-demo`. After `set image` a second ReplicaSet appears and the old one scales to 0 as the new scales to 3. `rollout history` lists revisions 1 and 2, and `undo` creates revision 3 matching the original.

### 2. Job and CronJob

```yaml
# batch.yaml
apiVersion: batch/v1
kind: Job
metadata:
  name: pi
spec:
  backoffLimit: 2                       # retry failed Pods up to twice
  ttlSecondsAfterFinished: 300          # delete the Job 5 minutes after it finishes
  template:
    spec:
      restartPolicy: Never              # required: Never or OnFailure
      containers:
        - name: pi
          image: perl:5.40
          command: ["perl", "-Mbignum=bpi", "-wle", "print bpi(30)"]
---
apiVersion: batch/v1
kind: CronJob
metadata:
  name: hello-every-minute
spec:
  schedule: "* * * * *"                 # every minute
  concurrencyPolicy: Forbid             # skip a run if the previous is still going
  successfulJobsHistoryLimit: 2
  jobTemplate:
    spec:
      template:
        spec:
          restartPolicy: OnFailure
          containers:
            - name: hello
              image: busybox:1.37
              command: ["sh", "-c", "date; echo hello from cron"]
```

```bash
kubectl apply -f batch.yaml
kubectl wait --for=condition=complete job/pi --timeout=60s
kubectl logs job/pi
sleep 70 && kubectl get jobs,cronjob
```

Expected output: `job.batch/pi condition met`, logs `3.14159265358979323846264338328`, and after a minute the CronJob shows `hello-every-minute-2851...` Jobs with `COMPLETIONS 1/1`. Clean up with `kubectl delete cronjob hello-every-minute`.

### 3. Autoscale with an HPA

```bash
# Make the Deployment CPU-aware: HPA needs a CPU request (we set 100m earlier)
kubectl expose deploy web --port 80                    # Service named web for load generation

kubectl autoscale deploy web --cpu-percent=50 --min=2 --max=6   # creates an HPA
kubectl get hpa web

# Generate load for about a minute from a temporary Pod
kubectl run load --rm -it --image=busybox:1.37 --restart=Never -- \
  sh -c 'end=$(( $(date +%s) + 90 )); while [ $(date +%s) -lt $end ]; do wget -q -O- http://web >/dev/null; done'

kubectl get hpa web -w                                  # watch it scale; Ctrl-C to stop
```

Expected output: initially `web   Deployment/web   cpu: 1%/50%   2   6   3`, since the HPA first trims 3 replicas down to the minimum over its stabilization window. During load the target climbs, for example `cpu: 180%/50%`, and `REPLICAS` rises toward `6`. After the load stops and about 5 minutes pass, replicas fall back to `2`. If TARGETS shows `<unknown>`, metrics-server is missing or the container has no CPU request.

The same HPA as YAML (the form you keep in Git):

```yaml
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: web
spec:
  scaleTargetRef: { apiVersion: apps/v1, kind: Deployment, name: web }
  minReplicas: 2
  maxReplicas: 6
  metrics:
    - type: Resource
      resource:
        name: cpu
        target: { type: Utilization, averageUtilization: 50 }   # percent of the CPU request
```

## Pitfalls

- **Treating a Secret as encrypted.** Base64 is encoding, not protection. Enable etcd encryption at rest, limit `get secret` RBAC, and use an external secret manager for sensitive values.
- **Expecting env vars to update.** Pods read environment variables only at start. After changing a ConfigMap, run `kubectl rollout restart deploy/web`, or mount it as a volume and have the app reload files. Better, use a hash of the config in a Pod template annotation (Helm does this commonly) so changes trigger a rollout.
- **Liveness probes that check dependencies.** If the database is down every Pod fails liveness and is restarted, making the outage worse. Keep liveness local and put dependency checks in readiness.
- **No readiness probe.** Rolling updates and scale-ups send traffic to Pods that are still booting, causing errors. Always define one for anything behind a Service.
- **No memory limit, or limit equal to a tiny request.** Without limits one leaky Pod can starve a node; limits set too low cause `OOMKilled` (exit code 137) loops. Observe real usage and set requests near typical usage and limits with headroom.
- **HPA without requests, or fighting `replicas`.** HPA CPU percent is relative to the request, so no request means no scaling. Remove `replicas` from the manifest when an HPA manages it, or each deploy resets the count.
- **Using a Deployment for a database.** Deployments give Pods random names and shared or ephemeral storage. Use a StatefulSet (or better, a managed database or operator).
- **CronJob surprises.** Missed schedules, overlapping runs and stacking history. Set `concurrencyPolicy`, `startingDeadlineSeconds`, history limits and `ttlSecondsAfterFinished`, and make jobs idempotent.

> **Note:** `latest` and other mutable image tags make rollbacks unreliable because `rollout undo` restores the same tag, which may now point to different code. Use immutable version tags or digests.

## Revision questions

<details>
<summary>What is the relationship between a Deployment, a ReplicaSet and a Pod?</summary>

A Deployment manages ReplicaSets, and each ReplicaSet manages a set of identical Pods. Changing the Pod template makes the Deployment create a new ReplicaSet and shift Pods from the old one gradually (rolling update). The old ReplicaSet is retained at zero replicas so rollback is quick.

</details>

<details>
<summary>When do you choose a StatefulSet over a Deployment?</summary>

When each replica needs a stable identity and its own persistent storage, such as a database or message broker. StatefulSets provide ordered, sticky Pod names (`db-0`), per-Pod PersistentVolumeClaims via `volumeClaimTemplates`, and stable DNS through a headless Service. For interchangeable stateless Pods, use a Deployment.

</details>

<details>
<summary>What is the difference between liveness, readiness and startup probes, and what happens when each fails?</summary>

Startup checks whether the app has finished booting and holds off the other probes; failing it long enough restarts the container. Readiness says whether the Pod can take traffic; failure removes it from Service endpoints without restarting. Liveness detects a stuck process; failure makes the kubelet restart the container.

</details>

<details>
<summary>What happens when a container exceeds its CPU limit versus its memory limit?</summary>

Over the CPU limit the container is throttled, so it runs slower but stays alive. Over the memory limit it is terminated by the kernel OOM killer and Kubernetes reports `OOMKilled` (exit code 137), then restarts it according to the restart policy.

</details>

<details>
<summary>Why are Kubernetes Secrets not truly secret by default, and how do you improve this?</summary>

They are only base64-encoded in etcd and readable by anyone with API access to them. Improve by enabling encryption at rest, tightening RBAC, avoiding committing them to Git unencrypted, and using an external secret manager or tools like Sealed Secrets, SOPS or External Secrets Operator.

</details>

<details>
<summary>An HPA targets 50% CPU. 4 replicas are running at 100% average CPU of their requests. How many replicas will it want?</summary>

`ceil(4 * 100 / 50) = 8`, subject to `maxReplicas` and the configured scale-up behaviour. The HPA computes utilisation against the CPU request, so the Pods must declare CPU requests and metrics-server must be running.

</details>

## Related

- [[kubernetes-basics]] for clusters, Pods, Services and the control plane
- [[kubernetes-networking-storage]] for Services, Ingress and the volumes StatefulSets claim
- [[helm]] for packaging these manifests with per-environment values
- [[deployment-strategies]] for blue-green and canary rollouts beyond the default rolling update
- [[prometheus-grafana]] for metrics that can drive custom autoscaling and alerts
- [[service-mesh]] for adding mTLS and traffic control on top of these workloads
- [[security-devsecops]] for securing Secrets, images and Pod permissions
