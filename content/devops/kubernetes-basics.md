---
title: "Kubernetes fundamentals"
summary: "How Kubernetes runs containers for you: the control plane and nodes, Pods, Deployments, Services, ConfigMaps, Secrets, namespaces, and driving it all with kubectl and YAML manifests."
parent: null
order: 70
level: intermediate
tags: [kubernetes]
updated: 2026-12-09
sources:
  - https://kubernetes.io/docs/concepts/overview/
  - https://kubernetes.io/docs/concepts/overview/components/
  - https://kubernetes.io/docs/concepts/workloads/pods/
  - https://kubernetes.io/docs/concepts/workloads/controllers/deployment/
  - https://kubernetes.io/docs/concepts/services-networking/service/
  - https://kubernetes.io/docs/concepts/configuration/configmap/
  - https://kubernetes.io/docs/concepts/configuration/secret/
  - https://kubernetes.io/docs/reference/kubectl/
  - https://kind.sigs.k8s.io/
---

## TL;DR

**Kubernetes** (often **K8s**) is a system that runs containers across a group of machines and keeps them running. You write YAML files describing what you want ("three copies of my API, reachable on port 80"), send them to the cluster with `kubectl apply`, and Kubernetes' controllers continuously work to make reality match. The key objects to learn first are **Pods** (running containers), **Deployments** (keep N Pods running and roll out new versions), **Services** (a stable address in front of Pods), and **ConfigMaps/Secrets** (configuration).

## Explained simply

### The problem, before any jargon

A **container** packages an app with everything it needs, and Docker can run one on one machine. Real systems are bigger: dozens of services, each needing several copies, spread over many machines. Someone has to decide which machine runs which copy, restart copies that crash, move them when a machine dies, roll out a new version without downtime, and send user traffic only to copies that are healthy. Doing this by hand at 3 a.m. does not scale.

A **container orchestrator** does it automatically, and **Kubernetes** (often written **K8s**) is the dominant one. The big shift it asks of you: you stop giving step-by-step orders ("start a container on server 2") and instead describe what should exist ("three copies of my web app, reachable on port 80"). Kubernetes keeps working, forever, to make reality match.

### The picture to keep in your head

Picture the head office of a restaurant chain.

- The **cluster** is the whole chain: head office plus all its kitchens.
- Head office is the **control plane**:
  - The **API server** is the reception desk. Every request, from you or from inside the system, goes through it.
  - **etcd** is the filing cabinet where every standing order is kept.
  - The **scheduler** decides which kitchen gets each new chef, based on how much room each kitchen has.
  - **Controllers** are managers who walk around checking: "the order says 3 chefs on pizza, I see 2, hire one." This endless compare-and-fix cycle is called **reconciliation**.
- Each kitchen is a **node**, a machine (virtual or physical) that runs your work. Its supervisor, the **kubelet**, makes sure the chefs assigned to that kitchen are actually working.
- A **Pod** is a chef: one running container (occasionally a chef plus an assistant sharing one workstation and one phone extension). Pods are **ephemeral**: a sick chef is never nursed back, only replaced by a new one, with a new internal address.
- A **Deployment** is a standing instruction: "always have 3 pizza chefs; when the recipe changes, retrain them a few at a time so the station never closes." The retraining is a **rolling update**.
- A **Service** is the pizza station's phone number. Customers call the number, not a particular chef, and the number stays the same while chefs come and go.
- **Labels** are name badges like `app: web`. A Service finds its chefs by badge (a **label selector**), not by name. Get the badge wrong and the phone rings into an empty room.
- A **ConfigMap** is the recipe card on the wall (settings); a **Secret** is the safe combination in an envelope (passwords, keys). One caution: a Secret is only base64-encoded by default, which is not encryption.
- A **namespace** is a separate floor of the building, such as `dev` or `team-payments`, for grouping and access control.

You write the standing orders as **YAML** files (called **manifests**) and hand them to reception with the command-line tool **kubectl**: `kubectl apply -f web.yaml`.

### Step by step: watching Kubernetes repair itself

Use a local practice cluster such as kind. The file `web.yaml` asks for a Deployment named `web` with `replicas: 3`, running `nginx:1.27`, Pods labelled `app: web`, plus a Service named `web` that selects `app: web` on port 80.

1. **Apply it.** `kubectl apply -f web.yaml`. Reception stores both objects in etcd.
2. **The managers act.** The Deployment controller sees 0 Pods but 3 wanted, and asks for 3. The scheduler picks a node for each. Each node's kubelet pulls the image and starts the container.
3. **Check.** `kubectl get deploy,pods,svc` shows `web 3/3` ready, three Pods with random suffixes such as `web-7c9d6b8f5d-4kq2x`, and a Service with a stable internal address such as `10.96.120.33`.
4. **Break it on purpose.** `kubectl delete pod -l app=web` deletes every Pod with that badge.
5. **Watch it heal.** Within seconds, `kubectl get pods` shows new names in `ContainerCreating`, then `Running`. The controller saw 0 instead of 3 and closed the gap. You did nothing.
6. **Reach it.** `kubectl port-forward svc/web 8080:80` and `curl localhost:8080` returns the nginx welcome page. The Service address never changed, even though every Pod behind it did.

| Moment | Desired | Actually running | Controller does |
| --- | --- | --- | --- |
| After apply | 3 | 0 | create 3 |
| Steady | 3 | 3 | nothing |
| After delete | 3 | 0 | create 3 new |

Compare that with a Pod created on its own (`kubectl run hello ...`): delete it and it is gone for good, because no standing instruction owns it. That is why real apps always run through a Deployment.

### Rolling out, and rolling back

Change the image to `nginx:1.28` and the Deployment creates new Pods a few at a time, removing old ones only once new ones report ready. Now push a typo, `nginx:does-not-exist`. The new Pods cannot download the image and sit in `ImagePullBackOff`. Because they never become ready, the old Pods keep serving users the whole time. `kubectl rollout undo deploy/web` returns to the previous version.

### Health checks and resource budgets

How does Kubernetes know a Pod is "ready" or "stuck"? You tell it with **probes**. A **readiness probe** asks "can this Pod take traffic right now?"; failing it removes the Pod from the Service but leaves it running. A **liveness probe** asks "is this process frozen?"; failing it repeatedly makes the kubelet restart the container.

Each container should also declare **requests** (the CPU and memory the scheduler reserves for it, for example `50m`, which is 0.05 of a CPU core, and `64Mi` of memory) and a memory **limit** (go over it and the container is killed with `OOMKilled`).

### How to spot what is going on

- A Pod stuck in `ImagePullBackOff`: wrong image name or tag, or no access to the registry.
- `CrashLoopBackOff`: the app keeps crashing; run `kubectl logs NAME --previous` to see the last crash.
- A Service that answers nothing: its selector does not match the Pods' labels; `kubectl describe svc web` shows no endpoints.
- Anything strange: `kubectl describe pod NAME` and read the Events at the bottom first, because many failures never reach the app's own logs.
- "My Pods disappeared": check the namespace; `kubectl get pods` only shows the current one (`-A` shows all).

## Core idea

### Why Kubernetes exists

[[docker-basics|Docker]] lets you run one container on one machine. In production you have dozens of services, each needing several copies, spread over many machines. Someone has to decide which machine runs what, restart containers that crash, replace machines that die, roll out new versions without downtime, and route traffic to whichever copies are healthy. Doing this by hand does not scale. A **container orchestrator** does it automatically; Kubernetes is the dominant one, originally from Google and now maintained by the CNCF (Cloud Native Computing Foundation). New minor versions ship roughly three times a year (1.34, 1.35, 1.36 and so on), and each is supported for about 14 months.

### Desired state and reconciliation

The single most important idea: Kubernetes is **declarative**. You store a **desired state** in the cluster ("replicas: 3"). Small programs called **controllers** run a **reconciliation loop** forever: observe the current state, compare it with the desired state, act to close the gap. If a Pod dies, the current count drops to 2, the controller notices, and it creates a new Pod. You never tell Kubernetes "start a container"; you tell it what should exist.

### Cluster architecture

```mermaid
flowchart TB
  U["kubectl / CI"] -->|HTTPS| API["kube-apiserver"]
  subgraph CP["Control plane"]
    API --- ETCD[("etcd")]
    SCH["kube-scheduler"] --> API
    CM["controller-manager"] --> API
  end
  subgraph N1["Worker node"]
    K1["kubelet"] --> R1["container runtime"]
    R1 --> P1["Pods"]
    KP1["kube-proxy"]
  end
  subgraph N2["Worker node"]
    K2["kubelet"] --> R2["container runtime"]
    R2 --> P2["Pods"]
  end
  K1 --> API
  K2 --> API
```

| Component | Where | Job |
| --- | --- | --- |
| **kube-apiserver** | Control plane | The front door. Every read and write (from you, controllers, nodes) goes through its REST API. |
| **etcd** | Control plane | A consistent key-value database holding all cluster objects. |
| **kube-scheduler** | Control plane | Picks a node for each new Pod based on resource requests and constraints. |
| **kube-controller-manager** | Control plane | Runs built-in controllers (Deployment, ReplicaSet, Node, Job...). |
| **kubelet** | Every node | Agent that makes sure the Pods assigned to its node are running. |
| **Container runtime** | Every node | Actually runs containers, usually **containerd** or CRI-O. |
| **kube-proxy** | Every node | Programs network rules so Service addresses reach Pods (some network plugins replace it). |

A **node** is a machine (VM or physical) that runs workloads. A **cluster** is the control plane plus its nodes. Managed offerings (Amazon EKS, Google GKE, Azure AKS) run the control plane for you.

### The core objects

Every object has the same four top-level fields: `apiVersion`, `kind`, `metadata` (name, namespace, **labels**) and `spec` (desired state). The cluster adds `status` (observed state).

- **Pod**: the smallest deployable unit. One or more containers that share a network address (they talk over `localhost`) and can share volumes. Pods are **ephemeral**: they get a new IP when recreated and are never "repaired", only replaced. You almost never create Pods directly.
- **ReplicaSet**: keeps a fixed number of identical Pods running. Managed for you by a Deployment.
- **Deployment**: the usual way to run a stateless app. It owns ReplicaSets and performs **rolling updates**: when you change the image, it creates a new ReplicaSet and gradually shifts Pods from old to new, and can **roll back**.
- **Service**: a stable virtual IP and DNS name in front of a changing set of Pods, chosen by a **label selector**. It load-balances across healthy Pods. Types (`ClusterIP`, `NodePort`, `LoadBalancer`) are covered in [[kubernetes-networking-storage]].
- **ConfigMap**: non-secret key-value configuration, injected as environment variables or files.
- **Secret**: like a ConfigMap but for sensitive values. By default Secrets are only **base64-encoded**, not encrypted; enable encryption at rest and restrict access with RBAC.
- **Namespace**: a named partition of the cluster for grouping and access control (`dev`, `team-payments`). Names must be unique within a namespace.

Other workload types you will meet: **StatefulSet** (stable identity and storage, for databases), **DaemonSet** (one Pod per node, for log agents), **Job** and **CronJob** (run to completion, on a schedule).

### Labels and selectors

**Labels** are key-value tags on objects (`app: web`, `tier: frontend`). **Selectors** query them. This loose coupling is how a Deployment finds its Pods and a Service finds its backends: nothing is linked by name, only by matching labels. Get the labels wrong and a Service silently has zero endpoints.

### Health checks and resources

- **Readiness probe**: "can this Pod receive traffic now?" If it fails, the Pod is removed from Service endpoints but not restarted.
- **Liveness probe**: "is this container stuck?" If it fails repeatedly, kubelet restarts the container.
- **Startup probe**: holds off the other probes while a slow app boots.
- **Resource requests**: the CPU and memory the scheduler reserves for the container. **Limits**: the maximum it may use; exceeding the memory limit gets the container killed (`OOMKilled`), exceeding CPU limit throttles it.

### Pod lifecycle

```mermaid
stateDiagram-v2
  [*] --> Pending: scheduled, pulling image
  Pending --> Running: containers started
  Running --> Succeeded: all exited 0
  Running --> Failed: a container exited non-zero
  Running --> Running: container restarted
  Succeeded --> [*]
  Failed --> [*]
```

You will also see container-level reasons in `kubectl get pods`, such as `ContainerCreating`, `CrashLoopBackOff` (keeps crashing, Kubernetes waits longer between restarts) and `ImagePullBackOff` (cannot pull the image).

### kubectl essentials

| Command | Purpose |
| --- | --- |
| `kubectl apply -f file.yaml` | Create or update objects declaratively |
| `kubectl get pods -o wide` | List objects (with node and IP) |
| `kubectl describe pod NAME` | Details plus recent **events**, the first place to debug |
| `kubectl logs NAME [-f] [--previous]` | Container logs; `--previous` shows the crashed instance |
| `kubectl exec -it NAME -- sh` | Shell inside a container |
| `kubectl port-forward svc/web 8080:80` | Tunnel a local port to a Service |
| `kubectl rollout status/undo deploy/web` | Watch or roll back a rollout |
| `kubectl delete -f file.yaml` | Delete what the file describes |

`kubectl` reads cluster address and credentials from a **kubeconfig** file (`~/.kube/config`); a **context** in it selects cluster, user and default namespace.

## Example

Use a local cluster: [kind](https://kind.sigs.k8s.io/) (`kind create cluster`), minikube, or Docker Desktop's Kubernetes. Output below is from a recent 1.3x cluster; names with random suffixes will differ.

### 1. Run and inspect a single Pod

```bash
kubectl create namespace demo
kubectl config set-context --current --namespace=demo   # make demo the default
kubectl run hello --image=nginx:1.27 --port=80          # quick imperative Pod
kubectl get pods -o wide
kubectl logs hello | tail -2
kubectl delete pod hello
kubectl get pods
```

Expected output (trimmed):

```text
namespace/demo created
Context "kind-kind" modified.
pod/hello created
NAME    READY   STATUS    RESTARTS   AGE   IP           NODE
hello   1/1     Running   0          8s    10.244.0.5   kind-control-plane
... Configuration complete; ready for start up
pod "hello" deleted
No resources found in demo namespace.
```

The Pod is gone for good after deletion because nothing owns it. That is why we use Deployments.

### 2. A Deployment and Service from YAML

```yaml
# web.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
spec:
  replicas: 3
  selector:
    matchLabels:
      app: web            # must match the Pod template labels below
  template:
    metadata:
      labels:
        app: web
    spec:
      containers:
        - name: nginx
          image: nginx:1.27
          ports:
            - containerPort: 80
          resources:
            requests: { cpu: 50m, memory: 64Mi }   # 50m = 0.05 CPU core
            limits:   { memory: 128Mi }
          readinessProbe:
            httpGet: { path: /, port: 80 }
---
apiVersion: v1
kind: Service
metadata:
  name: web
spec:
  selector:
    app: web              # sends traffic to Pods with this label
  ports:
    - port: 80            # Service port
      targetPort: 80      # container port
```

```bash
kubectl apply -f web.yaml
kubectl get deploy,pods,svc
kubectl delete pod -l app=web --wait=false   # kill all Pods on purpose
kubectl get pods                             # new ones appear
kubectl port-forward svc/web 8080:80 &       # then in another terminal:
curl -s localhost:8080 | grep title
```

Expected output (trimmed):

```text
deployment.apps/web created
service/web created
NAME                  READY   UP-TO-DATE   AVAILABLE
deployment.apps/web   3/3     3            3
NAME                       READY   STATUS    RESTARTS
pod/web-7c9d6b8f5d-4kq2x   1/1     Running   0
pod/web-7c9d6b8f5d-9wz7m   1/1     Running   0
pod/web-7c9d6b8f5d-tr5hn   1/1     Running   0
NAME          TYPE        CLUSTER-IP     PORT(S)
service/web   ClusterIP   10.96.120.33   80/TCP
...
NAME                       READY   STATUS              RESTARTS
web-7c9d6b8f5d-b8xlp       0/1     ContainerCreating   0
web-7c9d6b8f5d-h2c9r       1/1     Running             0
web-7c9d6b8f5d-qv6dn       0/1     ContainerCreating   0
<title>Welcome to nginx!</title>
```

The controller replaced the deleted Pods within seconds: reconciliation in action.

### 3. Configuration, a rolling update and a rollback

```yaml
# config.yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: web-config
data:
  GREETING: "hello from configmap"
---
apiVersion: v1
kind: Secret
metadata:
  name: web-secret
type: Opaque
stringData:                 # plain text here, stored base64-encoded
  API_KEY: "s3cr3t-demo"
```

```bash
kubectl apply -f config.yaml
# Inject both as environment variables into the Deployment
kubectl set env deploy/web --from=configmap/web-config
kubectl set env deploy/web --from=secret/web-secret
kubectl exec deploy/web -- printenv GREETING API_KEY

# Roll out a new image and watch it
kubectl set image deploy/web nginx=nginx:1.28
kubectl rollout status deploy/web

# Oops, a bad image tag
kubectl set image deploy/web nginx=nginx:does-not-exist
kubectl get pods | grep -v Running
kubectl rollout undo deploy/web
kubectl rollout history deploy/web
```

Expected output (trimmed):

```text
configmap/web-config created
secret/web-secret created
deployment.apps/web env updated
deployment.apps/web env updated
hello from configmap
s3cr3t-demo
deployment.apps/web image updated
Waiting for deployment "web" rollout to finish: 1 out of 3 new replicas have been updated...
deployment "web" successfully rolled out
deployment.apps/web image updated
NAME                   READY   STATUS             RESTARTS
web-5f8b9c7d44-xk2lp   0/1     ImagePullBackOff   0
deployment.apps/web rolled back
REVISION  CHANGE-CAUSE
...
```

Note that during the bad rollout the old Pods kept serving traffic: the Deployment only removes old Pods once new ones become ready. In real projects you would put the `env` settings in the YAML file and commit it, rather than using `kubectl set`, so Git stays the source of truth.

Clean up with `kubectl delete namespace demo`.

## Pitfalls

- **Creating bare Pods in production.** Nothing recreates them if they die or the node goes away. Always use a Deployment (or StatefulSet, DaemonSet, Job).
- **Selector and label mismatch.** If the Service selector does not match Pod labels, the Service has no endpoints and requests hang or fail. Check with `kubectl get endpointslices -l kubernetes.io/service-name=web` or `kubectl describe svc web`.
- **Using the `latest` tag.** You cannot tell which version is running, and rollbacks become meaningless. Pin explicit tags or digests.
- **No resource requests.** The scheduler then packs Pods blindly, nodes get overloaded, and noisy neighbours starve each other. Set requests for every container, and a memory limit.
- **Thinking Secrets are encrypted.** Base64 is an encoding, not encryption. Enable encryption at rest, restrict `get secrets` with RBAC, and consider an external secret store (see [[security-devsecops]]).
- **Liveness probes that check dependencies.** If the liveness probe fails when the database is down, Kubernetes restarts every Pod at once, making the outage worse. Liveness should only check the process itself; use readiness for dependencies.
- **Forgetting the namespace.** `kubectl get pods` shows only the current namespace. Use `-n NAME`, `-A` for all namespaces, or set it in your context.
- **Debugging with `logs` only.** Many failures (image pull, scheduling, probe failures) never reach the app's logs. Start with `kubectl describe` and read the Events at the bottom.

> **Note:** Everything in Kubernetes is desired state plus controllers that reconcile it. When something looks wrong, compare `spec` (what you asked for) with `status` and events (what happened), and fix the spec, not the running container.

## Revision questions

<details>
<summary>What is reconciliation, and which component performs it?</summary>

Reconciliation is the loop of comparing desired state (stored in etcd via the API server) with observed state and acting to close the gap. Controllers in the kube-controller-manager (and custom operators) perform it, for example the ReplicaSet controller creating a Pod when one disappears.

</details>

<details>
<summary>Why do we put a Service in front of Pods instead of calling Pod IPs directly?</summary>

Pods are ephemeral and get new IPs whenever they are replaced or scaled. A Service gives a stable virtual IP and DNS name, selects backends by label, and load-balances only to ready Pods.

</details>

<details>
<summary>What happens if you push an image tag that does not exist to a Deployment?</summary>

The Deployment creates a new ReplicaSet whose Pods go into `ErrImagePull` then `ImagePullBackOff`. Because the new Pods never become ready, the rolling update stalls and the old Pods keep serving. `kubectl rollout undo` returns to the previous ReplicaSet.

</details>

<details>
<summary>What is the difference between a readiness and a liveness probe?</summary>

A failing readiness probe removes the Pod from Service endpoints but leaves it running. A failing liveness probe makes the kubelet restart the container. Use readiness for "not ready to serve yet" and liveness only for "the process is stuck".

</details>

<details>
<summary>Name the control plane components and what each does.</summary>

kube-apiserver (the API every client uses), etcd (stores cluster state), kube-scheduler (assigns Pods to nodes) and kube-controller-manager (runs reconciliation controllers). On each node, the kubelet runs Pods via the container runtime.

</details>

<details>
<summary>Practical: scale the `web` Deployment to 5 replicas in two different ways.</summary>

Imperatively: `kubectl scale deploy/web --replicas=5`. Declaratively (preferred): change `replicas: 5` in `web.yaml` and run `kubectl apply -f web.yaml`. Check with `kubectl get deploy web`.

</details>

<details>
<summary>A Pod shows `CrashLoopBackOff`. How do you investigate?</summary>

Run `kubectl describe pod NAME` for events and exit codes (for example `OOMKilled`), then `kubectl logs NAME --previous` to see the output of the crashed container. Common causes are a bad command, missing config or secret, failing liveness probe, or a too-low memory limit.

</details>

## Related

- [[docker-basics]]
- [[kubernetes-networking-storage]]
- [[helm]]
- [[deployment-strategies]]
- [[monitoring-alerting]]
