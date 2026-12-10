---
title: "Deployment strategies"
summary: "How to replace a running version with a new one safely: recreate, rolling, blue-green and canary deployments, feature flags and dark launches, database changes that survive rollbacks, and how to roll back fast."
parent: ci-cd-pipelines
order: 10
level: intermediate
tags: [devops]
updated: 2026-12-09
sources:
  - https://kubernetes.io/docs/concepts/workloads/controllers/deployment/
  - https://kubernetes.io/docs/tasks/run-application/configure-liveness-readiness-startup-probes/
  - https://martinfowler.com/bliki/BlueGreenDeployment.html
  - https://martinfowler.com/bliki/CanaryRelease.html
  - https://martinfowler.com/articles/feature-toggles.html
  - https://martinfowler.com/bliki/ParallelChange.html
  - https://argoproj.github.io/argo-rollouts/
  - https://docs.aws.amazon.com/whitepapers/latest/overview-deployment-options/deployment-strategies.html
  - https://openfeature.dev/docs/reference/intro
  - https://sre.google/workbook/canarying-releases/
---

## TL;DR

A **deployment strategy** is the plan for swapping the running version of an app for a new one. **Recreate** stops everything then starts the new version (simple, but downtime). **Rolling** replaces instances a few at a time (no downtime, the default in Kubernetes). **Blue-green** runs a full copy of the new version beside the old and switches traffic at once (instant rollback, double cost). **Canary** sends a small percentage of real traffic to the new version and increases it only while metrics stay healthy (lowest risk). **Feature flags** go further by separating *deploying* code from *releasing* a feature. Whatever you choose, you need health checks, backward-compatible database changes and a rehearsed rollback.

## Explained simply

### The problem, before any jargon

Your app runs on a few servers and people are using it right now. Replacing the old copies with a new version can go wrong in three ways:

- **Downtime**: for a few seconds or minutes nothing answers, and users see errors.
- **A bad version reaches everyone**: the new code has a bug, and by the time you notice, every user has hit it.
- **You cannot go back**: undoing the change is slow, or impossible because the database was changed in a way the old code does not understand.

A **deployment strategy** is the plan for swapping old for new while keeping those three risks small. Each standard plan trades money, speed and safety differently.

### The picture to keep in your head

Think of a busy shop that needs all its light bulbs replaced while customers are inside.

- Each light fitting is an **instance** (also called a replica): one running copy of your app, such as a container or a virtual machine.
- The shop's front door, which decides which aisle a customer walks into, is the **load balancer**: the component that sends each incoming request to one instance.
- Before a new bulb is allowed to light an aisle, an electrician checks it works. That is a **readiness check**: the instance says "I am ready to receive traffic". A separate **liveness check** says "I am not stuck, do not restart me".
- When an old bulb is removed, you wait for the customers under it to finish what they are doing. That is **graceful shutdown**: the old instance stops taking new requests, finishes the ones in progress, then exits.
- Putting the old bulbs back is a **rollback**: returning to the previous version that was known to work.

Now the strategies are just different ways to change the bulbs:

- **Recreate**: close the shop, swap every bulb, reopen. Simple, but customers are turned away in between.
- **Rolling update**: swap a few bulbs at a time while the shop stays open. For a while some aisles have old bulbs and some have new ones.
- **Blue-green**: build a complete second shop next door (green) with new bulbs while the old shop (blue) keeps trading. Check green privately, then move the "Open" sign to green in one go. If something is wrong, move the sign back.
- **Canary**: put new bulbs in one small aisle and watch whether customers there trip or complain. If not, convert more aisles. (Miners once carried canaries as an early warning of gas, hence the name.)
- **Feature flag**: install new bulbs everywhere but leave them switched off, then flip switches aisle by aisle from a control panel.

The analogy breaks in one place: real bulbs do not share anything. Your instances usually share one database, and that is where most deployment trouble comes from (see below).

### Deploy versus release

**Deploy** means putting new code onto the servers. **Release** means letting users experience the new behaviour. With recreate or a plain rolling update they happen together. Canaries and feature flags pull them apart: you can deploy code that nobody sees yet (a **dark launch**), then release it to 1% of users, then everyone. The number of users a bad change can hurt is called the **blast radius**, and keeping it small is the whole point.

### Step by step: a rolling update of 4 instances

Say you run 4 instances of version 1.28 and want 1.29. Kubernetes (a popular system that runs containers for you) does rolling updates with two settings:

- **maxSurge**: how many extra instances may exist above the normal count during the update.
- **maxUnavailable**: how many may be missing below the normal count.

Use `maxSurge: 1` and `maxUnavailable: 0`. That means at most 5 instances exist at once, and at least 4 are always serving.

| Step | What happens | Old (1.28) ready | New (1.29) ready | Total |
| --- | --- | --- | --- | --- |
| 0 | Start | 4 | 0 | 4 |
| 1 | Start one new instance, wait for its readiness check | 4 | 1 | 5 |
| 2 | Remove one old instance (graceful shutdown) | 3 | 1 | 4 |
| 3 | Start a second new one, wait until ready | 3 | 2 | 5 |
| 4 | Remove an old one | 2 | 2 | 4 |
| 5 | Repeat twice more | 0 | 4 | 4 |

Two things to notice:

1. During steps 1 to 4, **both versions answer real users**. They must be able to work side by side with the same database.
2. Suppose the new version is broken and never passes its readiness check. Kubernetes stays stuck at step 1: the new instance never becomes ready, so no old instance is removed. All 4 old instances keep serving. You then run a rollback, which is another rolling update back to 1.28.

That rollback takes about as long as the rollout did. Blue-green and canary exist mainly to make going back faster.

### How the other strategies compare

- **Recreate** has downtime, and if the new version fails to start you stay down. Fine for development or jobs where two versions must never run at once.
- **Blue-green** costs double the servers during the switch, but the old copy is still fully running, so rollback is one switch and takes seconds.
- **Canary** sends a small share of real traffic (say 5%) to the new version and compares its **error rate** (share of failed requests) and **latency** (how long requests take) against the old version. If healthy, it steps up: 5%, 25%, 50%, 100%. If not, all traffic goes back. Tools that automate this are called **progressive delivery** tools (Argo Rollouts, Flagger, AWS CodeDeploy). Canary needs enough traffic: with 50 requests a day, 5% tells you nothing.
- **Feature flags** are `if` statements in your code controlled from outside: turn a feature on for staff, then 10% of users, then everyone, with no new deployment. Turning it off is an instant rollback of that one feature. Remove old flags once a feature is fully live, or they pile up.

### Why the database breaks rollbacks

Code can be swapped back in seconds; data cannot. Suppose version 2 renames the column `name` to `full_name`. During a rolling update, version 1 instances are still running and suddenly cannot find `name`. If you roll back, version 1 fails again for the same reason.

The fix is to spread the change over several releases, called **expand/contract** (or parallel change):

1. **Expand**: add `full_name` next to `name`; new code writes both and still reads `name`.
2. **Migrate**: copy old data into `full_name`, then switch reads to it.
3. **Contract**: in a later release, when no running version uses `name`, drop it.

At every step, the previous code version still works, so any single deployment can be undone.

### How to spot it

- Errors for a minute during every deploy: missing readiness checks or graceful shutdown.
- A load balancer config with two target groups called blue and green, or a router switch in the release script: blue-green.
- Dashboards comparing "canary" and "stable" error rates, or traffic weights like 5/95: canary.
- Code like `if flags.enabled("new-checkout", user)`: feature flags.
- A migration that renames or drops a column in the same release as the code change: a rollback waiting to fail.

## Core idea

### Deploy versus release

Two words that sound the same but are not:

- **Deploy**: put a new version of the code onto servers or containers.
- **Release**: let users actually experience the new behaviour.

Old-style deployments made them the same moment, so every deploy was a big-bang risk. Modern strategies separate them: you can deploy code that is dormant (dark), then release it to 1% of users, then everyone. The **blast radius**, how many users a bad change can hurt, shrinks dramatically.

### Building blocks

- **Instance** (replica): one running copy of the app, such as a container or VM.
- **Load balancer** or router: decides which instance gets each request (see [[networking-basics]]).
- **Health checks**: a **readiness** check says "I can accept traffic now"; a **liveness** check says "I am not stuck, do not restart me". Strategies rely on readiness to avoid sending traffic to instances that are still starting.
- **Graceful shutdown**: on SIGTERM an old instance stops accepting new requests, finishes in-flight ones, then exits. Without it, every deploy drops some requests.
- **Rollback**: returning to the previous known-good version. It should be one command or automatic.

### Recreate

Stop all old instances, then start the new ones. There is downtime between the two, and if the new version fails to start you are down until you fix or roll back. It is acceptable for dev environments, batch workers, or apps where two versions must never run at the same time (for example a single-writer job).

### Rolling update

Replace instances in small batches: start some new ones, wait until they are ready, remove some old ones, repeat. Kubernetes `Deployment` objects do this by default, controlled by two settings:

- **maxSurge**: how many extra instances may exist above the desired count during the update.
- **maxUnavailable**: how many may be unavailable below the desired count.

Both versions serve traffic during the rollout, so they must be compatible with each other and with the database. Rollback is another rolling update in reverse, which takes as long as the rollout.

### Blue-green

Run two complete environments: **blue** is live, **green** gets the new version. Test green privately, then flip the router so all traffic goes to green. Blue stays running untouched for a while, so rollback is just flipping back, in seconds.

Costs: double the infrastructure during the switch, and shared state (databases, queues) still has to work with both versions. Long-lived connections (WebSockets) need draining.

### Canary

Deploy the new version to a small subset, send it a small share of traffic (say 5%), and compare its **error rate**, **latency** and business metrics against the stable version. If healthy, step up (5%, 25%, 50%, 100%); if not, send all traffic back to stable. The name comes from canaries that miners carried as an early warning of gas.

**Progressive delivery** tools automate this analysis and promotion: Argo Rollouts and Flagger on Kubernetes, AWS CodeDeploy, and the traffic-splitting features of most cloud load balancers and service meshes. Canary needs good **observability** (metrics, logs, traces) and enough traffic to make the comparison meaningful; with 50 requests a day, 5% tells you nothing.

### Feature flags and dark launches

A **feature flag** (feature toggle) is a runtime switch in code: `if flags.enabled("new-checkout", user): ...`. Deploy the code with the flag off, then turn it on for staff, then 10% of users, then all, without a new deployment. Turning it off is an instant "rollback" of just that feature. A **dark launch** runs new code paths in production without users seeing results (for example, computing new recommendations and logging them) to test performance safely.

Flags are provided by services such as LaunchDarkly, Unleash, Flagsmith or cloud-native options; **OpenFeature** is a CNCF vendor-neutral API standard for flag evaluation. Flags are **technical debt**: remove them once a feature is fully released.

**A/B testing** looks similar but has a different goal: splitting users to measure which variant performs better for the business, rather than to reduce risk.

### Comparison

| Strategy | Downtime | Rollback speed | Extra infra cost | Two versions live at once | Risk to users |
| --- | --- | --- | --- | --- | --- |
| Recreate | Yes | Slow (redeploy) | None | No | All users at once |
| Rolling | No | Medium (roll back) | Small (surge) | Yes, briefly | Grows as rollout proceeds |
| Blue-green | No | Seconds (switch) | High (2x during switch) | No (switch is atomic) | All users at switch time |
| Canary | No | Seconds (shift traffic) | Small to medium | Yes, by design | Small slice first |
| Feature flag | No | Seconds (toggle) | None | Code paths, not deployments | Chosen segment |

```mermaid
flowchart TD
  Q1{"Can you afford downtime?"} -->|yes| RC[Recreate]
  Q1 -->|no| Q2{"Need instant rollback for the whole version?"}
  Q2 -->|no| RO[Rolling update]
  Q2 -->|yes| Q3{"Enough traffic and metrics to compare versions?"}
  Q3 -->|no| BG[Blue-green]
  Q3 -->|yes| CA["Canary (progressive delivery)"]
  RO --> FF["Add feature flags for risky features"]
  BG --> FF
  CA --> FF
```

```mermaid
stateDiagram-v2
  [*] --> Stable: v1 at 100%
  Stable --> Canary5: deploy v2, route 5%
  Canary5 --> Canary25: metrics healthy
  Canary25 --> Canary50: metrics healthy
  Canary50 --> Promoted: metrics healthy
  Promoted --> [*]: v2 at 100%
  Canary5 --> RolledBack: errors or latency up
  Canary25 --> RolledBack
  Canary50 --> RolledBack
  RolledBack --> [*]: v1 at 100%
```

### Databases: the part that breaks rollbacks

Code is easy to roll back; data is not. If v2 renames a column, v1 crashes after a rollback, and during a rolling or canary deploy v1 and v2 run at the same time. The answer is the **expand/contract** pattern (also called **parallel change**):

1. **Expand**: add the new column or table alongside the old one. Deploy code that writes both and reads the old.
2. **Migrate**: backfill existing data; switch reads to the new column.
3. **Contract**: once no running version uses the old column, remove it in a later release.

Every step is backward compatible with the previous code version, so any single deployment can be rolled back safely.

## Example

### 1. Rolling update and rollback with Kubernetes

Uses a local cluster (kind, minikube or Docker Desktop) and `kubectl`. See [[kubernetes-basics]] for the objects involved.

```yaml
# web.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
spec:
  replicas: 4
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge: 1            # at most 5 pods during the update
      maxUnavailable: 0      # never drop below 4 ready pods
  selector:
    matchLabels: { app: web }
  template:
    metadata:
      labels: { app: web }
    spec:
      containers:
        - name: web
          image: nginx:1.28
          ports: [{ containerPort: 80 }]
          readinessProbe:            # only receive traffic once this passes
            httpGet: { path: /, port: 80 }
            periodSeconds: 2
```

```bash
kubectl apply -f web.yaml
kubectl rollout status deployment/web
kubectl set image deployment/web web=nginx:1.29        # start a rolling update
kubectl rollout status deployment/web
kubectl set image deployment/web web=nginx:9.99-broken # a bad release
kubectl rollout status deployment/web --timeout=30s    # stalls: new pod cannot pull the image
kubectl get pods -l app=web
kubectl rollout undo deployment/web                    # back to the previous revision (1.29)
kubectl rollout history deployment/web
```

Expected output (abridged; pod names differ):

```text
deployment.apps/web created
deployment "web" successfully rolled out
deployment.apps/web image updated
Waiting for deployment "web" rollout to finish: 2 out of 4 new replicas have been updated...
deployment "web" successfully rolled out
deployment.apps/web image updated
Waiting for deployment "web" rollout to finish: 1 out of 4 new replicas have been updated...
error: timed out waiting for the condition
NAME                   READY   STATUS             RESTARTS   AGE
web-6d8f9c7b5-2kq9x    1/1     Running            0          40s
web-6d8f9c7b5-8hj2m    1/1     Running            0          38s
web-6d8f9c7b5-p4n7c    1/1     Running            0          36s
web-6d8f9c7b5-x9w3r    1/1     Running            0          34s
web-7f5c8d9e1-qz6lt    0/1     ImagePullBackOff   0          30s
deployment.apps/web rolled back
REVISION  CHANGE-CAUSE
1         <none>
3         <none>
4         <none>
```

Because `maxUnavailable: 0`, the broken version never replaced a healthy pod: all four 1.29 pods kept serving while the bad pod failed. `undo` re-applies revision 2 as the new revision 4. In production, add `kubectl annotate deployment/web kubernetes.io/change-cause="..."` so history shows why each revision exists.

### 2. Blue-green switch with nginx and Docker

```bash
docker network create bg
docker run -d --name blue  --network bg hashicorp/http-echo -listen=:5678 -text="v1 (blue)"
docker run -d --name green --network bg hashicorp/http-echo -listen=:5678 -text="v2 (green)"

mkdir -p bgconf
echo 'upstream live { server blue:5678; }' > bgconf/upstream.inc      # blue is live; .inc is not auto-loaded
cat > bgconf/default.conf <<'EOF'
include /etc/nginx/conf.d/upstream.inc;
server {
  listen 80;
  location / { proxy_pass http://live; }
}
EOF
docker run -d --name router --network bg -p 8080:80 -v "$PWD/bgconf:/etc/nginx/conf.d" nginx:stable

curl -s localhost:8080
docker exec router wget -qO- http://green:5678            # test green privately before switching

echo 'upstream live { server green:5678; }' > bgconf/upstream.inc
docker exec router nginx -s reload                         # atomic switch, no dropped connections
curl -s localhost:8080

echo 'upstream live { server blue:5678; }' > bgconf/upstream.inc   # rollback = switch back
docker exec router nginx -s reload && curl -s localhost:8080
docker rm -f blue green router && docker network rm bg
```

Expected output:

```text
v1 (blue)
v2 (green)
2026/12/06 10:30:00 [notice] 1#1: signal process started
v2 (green)
2026/12/06 10:30:05 [notice] 1#1: signal process started
v1 (blue)
```

`nginx -s reload` starts new worker processes with the new config and lets old workers finish their requests, so the switch drops nothing. Cloud load balancers do the same by changing target groups or DNS weights.

### 3. Canary with a percentage feature flag in code

Feature flags let you canary a single feature without separate deployments. This self-contained Python example buckets users deterministically, so the same user always gets the same experience as the percentage rises.

```python
# flags.py
import hashlib

ROLLOUT = {"new-checkout": 10}          # percent of users; in real life loaded from a flag service

def enabled(flag: str, user_id: str) -> bool:
    pct = ROLLOUT.get(flag, 0)
    digest = hashlib.sha256(f"{flag}:{user_id}".encode()).hexdigest()
    bucket = int(digest[:8], 16) % 100   # stable bucket 0-99 per user and flag
    return bucket < pct

def checkout(user_id: str) -> str:
    if enabled("new-checkout", user_id):
        return "new"                     # new code path, deployed but gated
    return "old"

if __name__ == "__main__":
    users = [f"user-{i}" for i in range(10_000)]
    for pct in (0, 10, 50, 100):
        ROLLOUT["new-checkout"] = pct
        share = sum(checkout(u) == "new" for u in users) / len(users)
        print(f"rollout {pct:>3}% -> {share:.1%} of users on new checkout, user-42 sees {checkout('user-42')}")
```

```bash
python3 flags.py
```

Expected output (deterministic, because the bucketing uses SHA-256):

```text
rollout   0% -> 0.0% of users on new checkout, user-42 sees old
rollout  10% -> 10.2% of users on new checkout, user-42 sees new
rollout  50% -> 49.3% of users on new checkout, user-42 sees new
rollout 100% -> 100.0% of users on new checkout, user-42 sees new
```

Once a user is in the new group, they stay there as the percentage grows, because their bucket never changes. In production you watch error rate and conversion for the "new" group at each step, and setting the percentage to 0 is your instant rollback.

## Pitfalls

- **No readiness checks.** Traffic reaches new instances before they have loaded config or warmed caches, causing errors on every deploy. Define readiness probes or load balancer health checks that reflect real readiness.
- **Ignoring graceful shutdown.** Old instances killed mid-request drop users' requests during every rollout. Handle SIGTERM, stop accepting new connections, drain, then exit; give the platform a long enough termination grace period.
- **Breaking database changes.** Renaming or dropping a column in the same release as the code change makes rollbacks and mixed-version rollouts crash. Use expand/contract over several releases.
- **Canary without metrics.** Sending 5% of traffic to a new version and not comparing it to the baseline is just a slow rollout. Define success criteria (error rate, p99 latency) up front and automate the analysis.
- **Blue-green with shared, mutable state forgotten.** Switching code is instant, but sessions, caches, queues and schema still have to work for both colours. Keep sessions external and changes backward compatible.
- **Never practising rollback.** A rollback path that has never been run fails when you need it most. Rehearse it, keep previous artifacts available, and make it one command or automatic.
- **Feature flags that live forever.** Hundreds of stale flags make code unreadable and create untested combinations. Give each flag an owner and an expiry, and remove it after full rollout.

> **Note:** The safest deployment is small, observable and reversible. Pick the strategy that lets you detect a bad change quickly and undo it in seconds, and keep database changes backward compatible so undoing is always possible.

## Revision questions

<details>
<summary>What is the difference between deploying and releasing?</summary>

Deploying puts new code onto running infrastructure; releasing exposes the new behaviour to users. Feature flags, dark launches and canaries separate the two, so code can be deployed safely and released gradually or rolled back without redeploying.

</details>

<details>
<summary>Why does blue-green give faster rollback than a rolling update?</summary>

In blue-green the old environment is still fully running, so rollback is a single router or DNS switch. A rolling update has already replaced old instances, so rolling back means another full rollout of the old version.

</details>

<details>
<summary>In a Kubernetes rolling update with `replicas: 4`, `maxSurge: 1` and `maxUnavailable: 0`, what is the maximum and minimum number of pods during the rollout?</summary>

At most 5 pods exist (4 + 1 surge), and at least 4 are available at all times because none may be unavailable. Kubernetes starts one new pod, waits for it to be ready, then removes one old pod, and repeats.

</details>

<details>
<summary>What would happen if release v2 renamed `users.name` to `users.full_name` in one migration and you used a rolling update?</summary>

During the rollout, v1 instances still query `users.name` and start failing as soon as the migration runs; a rollback to v1 would also fail. Use expand/contract: add `full_name`, write both, backfill, switch reads, and drop `name` only in a later release.

</details>

<details>
<summary>When is a canary release not worth it?</summary>

When traffic is too low to produce statistically meaningful metrics in a reasonable time, or when you lack the observability to compare versions. In those cases, blue-green with good smoke tests, or feature flags for risky changes, gives more value for less complexity.

</details>

<details>
<summary>Practical: write the commands to pause a Kubernetes rollout that looks bad, inspect it, and roll back to a specific revision.</summary>

```bash
kubectl rollout pause deployment/web            # stop further pod replacement
kubectl rollout history deployment/web          # list revisions
kubectl rollout history deployment/web --revision=3   # inspect one
kubectl rollout resume deployment/web           # undo refuses to run on a paused deployment
kubectl rollout undo deployment/web --to-revision=3   # roll back to it right away
```

</details>

## Related

- [[ci-cd-pipelines]]
- [[kubernetes-basics]]
- [[monitoring-alerting]]
- [[sre-incidents]]
- [[git-workflows]]
- [[backend/orm-migrations]]
