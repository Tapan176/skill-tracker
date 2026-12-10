---
title: "Service mesh"
summary: "A service mesh moves mTLS, retries, traffic splitting and telemetry out of application code into the platform. Compare sidecar and ambient modes, Istio and Linkerd, and learn when you do not need one."
parent: kubernetes-basics
order: 30
level: advanced
tags: [devops, kubernetes, service-mesh, networking]
updated: 2026-12-09
sources:
  - https://istio.io/latest/docs/overview/what-is-istio/
  - https://istio.io/latest/docs/ambient/overview/
  - https://istio.io/latest/docs/concepts/traffic-management/
  - https://istio.io/latest/docs/tasks/security/authentication/authn-policy/
  - https://linkerd.io/2/overview/
  - https://gateway-api.sigs.k8s.io/mesh/
---

## TL;DR

A **service mesh** is an infrastructure layer that handles service-to-service communication inside a cluster: automatic **mTLS** encryption and identity, retries and timeouts, traffic splitting for canary releases, and uniform metrics and traces, all without changing application code. Traditionally it works by injecting a **sidecar proxy** next to every Pod; newer **ambient mode** uses shared per-node and optional per-namespace proxies instead. **Istio** is the feature-rich option, **Linkerd** the lightweight one. A mesh adds real complexity and cost, so many clusters should skip it.

## Explained simply

### The problem, before any jargon

Split an application into many small services (an online shop might have `frontend`, `orders`, `payments`, `stock`) and they spend all day calling each other over the network. Networks are unreliable and shared, so every one of those calls needs the same care:

- **Encryption**, so nobody inside the cluster can read the traffic.
- **Proof of identity**, so `orders` knows the caller really is `frontend` and not some compromised Pod.
- **Timeouts and retries**, so one slow service does not hang everything.
- **Measurements**: how many calls, how many failed, how long they took.

Without help, each team writes this code itself, in its own language, slightly differently, and some forget parts. A Go team, a Java team and a Python team end up maintaining three versions of the same networking logic. A **service mesh** moves all of that out of the application code and into the platform, so it is applied the same way to every service, without changing the apps.

### The picture to keep in your head

Picture a large company where staff phone other departments all day.

- Every desk gets a **personal assistant** who handles every call. You just say "get me Orders". That assistant is the **sidecar proxy**: an extra container placed inside every Pod, through which all of the Pod's network traffic is quietly redirected. Istio uses a proxy called **Envoy**; Linkerd uses its own small proxy written in Rust.
- Assistants on both ends show each other ID badges and talk only over a scrambled line. That is **mTLS** (mutual TLS): both sides present a **certificate**, a signed digital ID card, so each side proves who it is and the traffic is encrypted.
- **HR** issues those badges, makes them expire about daily, and sends every assistant the company rules ("Marketing may not call Payroll", "send 10% of calls to the new Orders team"). HR is the **control plane**. The assistants, who carry and check the actual calls, together form the **data plane**.
- A badge names a *role*, not a desk number. In Kubernetes the role is the Pod's **ServiceAccount**, written as an ID like `spiffe://cluster.local/ns/shop/sa/orders` (a **SPIFFE ID**). Rules based on identity are much stronger than rules based on IP addresses, which change all the time.

**Ambient mode** (Istio, generally available since version 1.24 in November 2024) uses fewer assistants: one **receptionist per floor** (the **ztunnel**, one per node) handles badges and scrambling for everyone on that floor, and a **specialist secretary** (a **waypoint proxy**) is added only for departments that need clever routing. Cheaper, but more shared.

### Step by step: one call from frontend to orders

Setup: namespace `shop` with sidecars injected, strict mTLS on, a rule that only `frontend` may call `orders`, and a routing rule sending 90% of traffic to `orders` v1 and 10% to v2, with up to 3 retries and a 3-second overall timeout.

1. **The frontend code calls `http://orders/checkout`**, plain HTTP, as if no mesh existed.
2. **Network rules inside the Pod redirect the call to the frontend's own sidecar.** The app never notices.
3. **The sidecar picks a destination.** The control plane has told it about every `orders` Pod and the 90/10 rule. It rolls the dice: this time, v1.
4. **The sidecar opens an mTLS connection** to the sidecar in the chosen `orders` Pod, presenting the frontend's certificate.
5. **The orders sidecar checks the certificate**: it is valid, signed by the mesh's certificate authority, and says `sa/frontend`. The authorization rule allows `frontend`, so the call goes through. A call from `sa/marketing` would be refused here with no code change in `orders`.
6. **The orders sidecar hands the request to the orders app** over the Pod's local network, again as plain HTTP.
7. **Suppose orders v1 replies 503** (temporarily unavailable). The frontend's sidecar sees the 5xx, waits briefly and retries, possibly on another Pod. The second try returns 200. The frontend app only ever sees the 200.
8. **Both sidecars record the call**: source, destination, status code, duration. These become Prometheus metrics such as success rate and latency per service pair, for every service, for free.

| Step | Who acts | What they decide |
| --- | --- | --- |
| 2 | Pod network rules | send traffic through the sidecar |
| 3 | client sidecar | which version and Pod (90/10 weight) |
| 4 to 5 | both sidecars | encrypt; verify identity; allow or deny |
| 7 | client sidecar | retry on 5xx, within the 3-second timeout |
| 8 | both sidecars | record metrics and trace spans |

Over many calls, the split shows up in numbers: run 50 requests and you might count 46 to v1 and 4 to v2, close to the expected 45 and 5. That is a **canary release** (trying a new version on a small share of traffic) done purely in mesh configuration.

### What the mesh costs you

Assistants are not free. In sidecar mode every Pod gets an extra container, so memory and CPU grow with the number of Pods; each call passes through two proxies, adding typically around a millisecond or less per proxy; and Pods must restart to join the mesh or pick up a new proxy version. Ambient mode cuts most of that overhead. Beyond resources, a mesh is one more complex system your team must install, upgrade, debug and secure.

A few things it does *not* do for you:

- **Retries can be harmful.** Retrying a "charge the card" call that actually succeeded can charge twice. Only retry calls that are safe to repeat (**idempotent**).
- **Tracing still needs the app's help.** Each app must forward the trace headers it receives, or the proxies' spans will not join into one trace.

### Istio or Linkerd, in one sentence each

- **Istio**: very feature-rich (advanced routing, multi-cluster, VMs, gateways), offers both sidecar and ambient modes, and has many settings to learn.
- **Linkerd**: smaller, faster and simpler with sensible defaults, sidecar-only; check its current release licensing terms before choosing (they changed in February 2024).

### When you will meet this

- A security or compliance requirement says "encrypt and authenticate all service-to-service traffic": a mesh with strict mTLS is the usual answer.
- Many teams, many languages, and inconsistent retry and timeout behaviour causing outages.
- You want canary releases by percentage without touching Deployments.
- You see Pods showing `2/2` containers ready when the app has one container: that second one is a sidecar.
- With only a few services, or one simple need (just encryption, just canaries, just metrics), a lighter tool (WireGuard encryption in the network plugin, Argo Rollouts, OpenTelemetry) is often the better choice.

## Core idea

### The problem

In a microservice system, every service calls others over the network, and networks fail. Each team ends up re-implementing the same concerns in every language: encrypt traffic, authenticate callers, retry safely, time out, balance load, emit metrics. Libraries solve this per language, but a Go service, a Java service and a Python service each need their own version, kept in sync.

A **service mesh** pulls those concerns out of the code and into the platform, so they are applied uniformly. Mesh traffic is often called **east-west** (service to service inside the cluster), as opposed to **north-south** (from outside in, handled by an Ingress or gateway, see [[kubernetes-networking-storage]]).

### Control plane and data plane

Every mesh has two parts:

- The **data plane** is the set of proxies that actually carry and inspect traffic. It enforces policy and records telemetry.
- The **control plane** is the brain. It watches Kubernetes for Services, Pods and your mesh configuration, issues **certificates** and pushes configuration to all proxies.

```mermaid
flowchart TB
  CP["Control plane (config, CA, discovery)"]
  subgraph PodA["Pod A"]
    A["App A"] --- PA["Sidecar proxy"]
  end
  subgraph PodB["Pod B"]
    B["App B"] --- PB["Sidecar proxy"]
  end
  CP -.->|"config and certs"| PA
  CP -.->|"config and certs"| PB
  PA ==>|"mTLS"| PB
```

### Sidecar mode

In the classic design a **sidecar** proxy container is added to every Pod (typically automatically, by a mutating admission webhook when the namespace is labelled). iptables rules or the CNI redirect all inbound and outbound traffic of the app through the proxy, so the application is unaware. Istio uses **Envoy**, a general-purpose C++ proxy; Linkerd uses `linkerd2-proxy`, a purpose-built Rust micro-proxy.

Benefits: strong per-Pod isolation, mature, full L7 features everywhere. Costs: one extra container per Pod (memory and CPU multiplied by Pod count), extra latency per hop (typically about a millisecond or less per proxy), sidecars must be injected so Pods need restarting to join or upgrade, and startup and shutdown ordering bugs (the app starting before its proxy is ready). Kubernetes **native sidecar containers** (init containers with `restartPolicy: Always`, GA in Kubernetes 1.33) fix the ordering problem, and Istio and Linkerd use them where available.

### Ambient mode (Istio)

**Ambient mode** is Istio's sidecar-less data plane, generally available since Istio 1.24 (November 2024). It splits the proxy in two layers:

- **ztunnel** ("zero-trust tunnel"): a lightweight per-node agent (a DaemonSet written in Rust) that provides **L4** features: mTLS encryption, workload identity, simple authorization and TCP telemetry. Traffic between nodes travels over **HBONE** (HTTP-based overlay network, an HTTP/2 CONNECT tunnel with mTLS).
- **waypoint proxy**: an optional Envoy deployment per namespace or service that you add only where you need **L7** features: HTTP routing, retries, traffic splitting, header-based authorization.

You enroll a namespace with the label `istio.io/dataplane-mode=ambient`; no Pod restarts or injection are needed.

```mermaid
flowchart LR
  subgraph Node1["Node 1"]
    P1["Pod A"] --> Z1["ztunnel"]
  end
  subgraph Node2["Node 2"]
    Z2["ztunnel"] --> P2["Pod B"]
  end
  Z1 ==>|"mTLS over HBONE"| W["Waypoint proxy (optional L7)"]
  W ==> Z2
```

| | Sidecar | Ambient |
| --- | --- | --- |
| Proxy per | Pod | Node (L4) plus optional waypoint (L7) |
| Resource overhead | High, scales with Pod count | Much lower |
| L7 features | Everywhere, always | Only where a waypoint is deployed |
| Adoption | Label namespace, restart Pods | Label namespace, no restart |
| Maturity | Longest track record | GA since 1.24, growing |

Linkerd stays sidecar-based (with its small Rust proxy) and has not adopted an ambient model.

### Istio and Linkerd compared

| | Istio | Linkerd |
| --- | --- | --- |
| Proxy | Envoy sidecars, or ambient ztunnel and waypoint | `linkerd2-proxy` sidecars |
| Scope | Very broad: advanced routing, multi-cluster, VM support, ingress/egress gateways, WASM extensions | Focused: mTLS, metrics, retries, timeouts, traffic split, multi-cluster |
| Complexity | Higher, many CRDs and knobs | Lower, opinionated defaults |
| Footprint | Larger | Smaller and faster |
| Governance | CNCF graduated | CNCF graduated |
| Licensing note | Open source under Apache 2.0 | Open-source code Apache 2.0, but since February 2024 Buoyant publishes stable release artifacts only through a paid or small-company-free distribution, with open-source users building from source or following edge releases. Check current terms before choosing |

Other options exist: **Cilium Service Mesh** (eBPF-based, can run sidecar-free alongside Cilium CNI) and Consul from HashiCorp. All major meshes are converging on the Kubernetes **Gateway API** (including its **GAMMA** initiative for mesh traffic) so that `HTTPRoute` can configure east-west routing in a portable way, in addition to mesh-specific CRDs such as Istio's `VirtualService`.

### What the mesh gives you

**mTLS and identity.** **mTLS** (mutual TLS) means both sides of a connection present certificates, so each proves who it is and traffic is encrypted. The control plane runs a **CA** (certificate authority) that issues short-lived certificates to each workload, with identity based on the Kubernetes **ServiceAccount**, expressed as a **SPIFFE** ID (`spiffe://cluster.local/ns/shop/sa/orders`). Certificates rotate automatically (Istio defaults to about 24 hours). Linkerd enables mTLS for meshed TCP traffic by default. In Istio, you choose the mode with a `PeerAuthentication` policy: `PERMISSIVE` (accept plaintext and mTLS, handy during migration) or `STRICT` (mTLS only).

**Authorization.** With cryptographic identity you can write "only `frontend` may call `orders` on `POST /orders`": Istio `AuthorizationPolicy`, Linkerd `Server` and `AuthorizationPolicy`. This is zero-trust networking, an upgrade over IP-based NetworkPolicies.

**Traffic management.** Route by header, path or weight. Splitting 90% to v1 and 10% to v2 gives a **canary release** (see [[deployment-strategies]]) without touching Deployments or Services.

**Resilience.** Per-route **retries** (with budget), **timeouts**, **circuit breaking** and **outlier detection** (eject unhealthy endpoints), plus **fault injection** to test failures on purpose. Retries are dangerous for non-idempotent calls, so configure them deliberately.

**Observability.** Proxies see every request, so you get golden-signal metrics (request rate, success rate, latency by source and destination) with no code changes, plus access logs and trace spans. Note that tracing still requires apps to **forward trace headers** (see [[opentelemetry]]) so proxy spans join into one trace. Metrics are Prometheus-compatible (see [[prometheus-grafana]]); Istio ships a Kiali console, and Linkerd has Linkerd Viz.

### When you do not need a mesh

A mesh is not free: more moving parts, more CPU and memory, a new thing to upgrade, debug and secure, and a learning curve for the whole team. Skip it when:

- You have a handful of services, or a monolith.
- Your only need is encryption between Pods: consider **Cilium or Calico transparent encryption (WireGuard)**, or cloud-managed options.
- You only need canary rollouts: an Ingress or Gateway API with weights, or **Argo Rollouts** / **Flagger**, may be enough.
- You only need uniform metrics: use [[opentelemetry]] and eBPF-based tools.
- Client libraries (gRPC retries and timeouts, resilience libraries) already cover your languages.

Adopt a mesh when you have many services across teams and languages, a compliance need for mTLS and identity-based authorization everywhere, need consistent traffic policy and telemetry, or run multi-cluster. Start small: mesh one namespace, use `PERMISSIVE`, measure, then expand.

## Example

Requirements: Docker, `kind`, `kubectl`, `istioctl` (Istio 1.24 or later; download from istio.io/latest/docs/setup/getting-started). Outputs are trimmed.

### 1. Install Istio and inject sidecars

```bash
kind create cluster --name mesh
istioctl install --set profile=demo -y            # demo profile: all features, low resources, NOT for production
kubectl -n istio-system get pods                  # istiod (control plane) plus gateways

kubectl create namespace shop
kubectl label namespace shop istio-injection=enabled   # auto-inject sidecars for new Pods here
```

Deploy two versions of a tiny web app and a client:

```yaml
# app.yaml
apiVersion: apps/v1
kind: Deployment
metadata: { name: hello-v1, namespace: shop }
spec:
  replicas: 1
  selector: { matchLabels: { app: hello, version: v1 } }
  template:
    metadata: { labels: { app: hello, version: v1 } }
    spec:
      containers:
        - name: web
          image: hashicorp/http-echo:1.0
          args: ["-text=hello v1", "-listen=:5678"]    # always replies "hello v1"
          ports: [{ containerPort: 5678 }]
---
apiVersion: apps/v1
kind: Deployment
metadata: { name: hello-v2, namespace: shop }
spec:
  replicas: 1
  selector: { matchLabels: { app: hello, version: v2 } }
  template:
    metadata: { labels: { app: hello, version: v2 } }
    spec:
      containers:
        - name: web
          image: hashicorp/http-echo:1.0
          args: ["-text=hello v2", "-listen=:5678"]
          ports: [{ containerPort: 5678 }]
---
apiVersion: v1
kind: Service
metadata: { name: hello, namespace: shop }
spec:
  selector: { app: hello }                # matches both versions
  ports: [{ name: http, port: 80, targetPort: 5678 }]   # name http lets Istio detect the protocol
---
apiVersion: v1
kind: Pod
metadata: { name: client, namespace: shop }
spec:
  containers:
    - name: curl
      image: curlimages/curl:8.10.1
      command: ["sleep", "infinity"]
```

```bash
kubectl apply -f app.yaml
kubectl -n shop wait --for=condition=ready pod --all --timeout=120s
kubectl -n shop get pods
for i in 1 2 3 4 5 6; do kubectl -n shop exec client -c curl -- curl -s hello; done
```

Expected output: each Pod reports `READY 2/2` (app container plus `istio-proxy` sidecar). The six curl calls alternate roughly evenly between `hello v1` and `hello v2`, as ordinary Kubernetes load balancing.

### 2. Enforce strict mTLS

```yaml
# mtls.yaml
apiVersion: security.istio.io/v1
kind: PeerAuthentication
metadata:
  name: default
  namespace: shop
spec:
  mtls:
    mode: STRICT          # reject any plaintext connection to meshed Pods in this namespace
```

```bash
kubectl apply -f mtls.yaml

# From inside the mesh: still works, the sidecars negotiate mTLS transparently
kubectl -n shop exec client -c curl -- curl -s hello

# From a Pod OUTSIDE the mesh (no sidecar): plaintext is rejected
kubectl create namespace legacy
kubectl -n legacy run plain --image=curlimages/curl:8.10.1 --restart=Never \
  --command -- curl -sv --max-time 5 http://hello.shop/
kubectl -n legacy logs plain | tail -3

# Prove the client's identity certificate in its sidecar
istioctl proxy-config secret client.shop | head -3
```

Expected output: the first call prints `hello v1` or `hello v2`. The plain Pod's log shows `Recv failure: Connection reset by peer` (the sidecar refuses non-mTLS traffic). `istioctl proxy-config secret` lists a `default` certificate and a `ROOTCA`, both `ACTIVE`, belonging to the Pod's ServiceAccount identity.

### 3. Traffic splitting (canary) and retries

```yaml
# routing.yaml
apiVersion: networking.istio.io/v1
kind: DestinationRule
metadata: { name: hello, namespace: shop }
spec:
  host: hello
  subsets:                        # name groups of Pods by label
    - name: v1
      labels: { version: v1 }
    - name: v2
      labels: { version: v2 }
---
apiVersion: networking.istio.io/v1
kind: VirtualService
metadata: { name: hello, namespace: shop }
spec:
  hosts: [hello]
  http:
    - route:
        - destination: { host: hello, subset: v1 }
          weight: 90              # 90% of requests stay on v1
        - destination: { host: hello, subset: v2 }
          weight: 10              # 10% canary to v2
      timeout: 3s                 # overall per-request deadline
      retries:
        attempts: 3               # retry up to 3 times
        perTryTimeout: 1s
        retryOn: 5xx,connect-failure
```

```bash
kubectl apply -f routing.yaml
for i in $(seq 1 50); do kubectl -n shop exec client -c curl -- curl -s hello; done | sort | uniq -c
```

Expected output, which varies a little because routing is random:

```text
     46 hello v1
      4 hello v2
```

Change the weights to 50/50 and re-apply, and the counts move to about 25 each. No Deployment or Service was modified; only mesh configuration changed. To see ambient mode instead, install with `istioctl install --set profile=ambient -y`, label a namespace `istio.io/dataplane-mode=ambient`, and notice the Pods stay `1/1` because there is no sidecar.

## Pitfalls

- **Adopting a mesh too early.** For a few services the operational cost exceeds the benefit. Write down the concrete problem (mTLS compliance, canary routing) and check whether something simpler solves it.
- **Retry storms and non-idempotent retries.** Retrying `POST /charge` can double-charge, and retries at several layers multiply load during an outage. Retry only idempotent calls, cap attempts, and avoid combining app-level and mesh-level retries.
- **Protocol detection and port naming.** Istio needs the Service port named `http`, `grpc` and so on (or `appProtocol`) to apply L7 routing; otherwise traffic is treated as opaque TCP and VirtualService HTTP rules silently do nothing.
- **Sidecar startup and shutdown races.** The app may start before its proxy is ready and fail its first calls, or the proxy exits before the app finishes in-flight requests. Use native sidecars (Kubernetes 1.33+), hold-application-until-proxy-starts settings, and sensible `terminationGracePeriodSeconds`.
- **Jumping straight to STRICT mTLS.** Non-meshed clients, probes or data-plane components break. Start with `PERMISSIVE`, check that all traffic is mTLS in the mesh dashboards, then switch to `STRICT`.
- **Forgetting that tracing needs header propagation.** The proxy cannot know that an incoming request caused an outgoing one. The application must forward the trace headers, ideally by using OpenTelemetry.
- **Upgrade drift and cost.** Sidecars must be restarted after each control-plane upgrade; skipped minor versions are unsupported. Plan canary upgrades of the control plane, and budget for the extra memory and CPU of proxies.

> **Note:** Check each project's current licensing and release model before committing. In particular, since 2024 the Linkerd project's stable release artifacts are distributed by Buoyant under its own terms, while Istio and Cilium publish upstream releases.

## Revision questions

<details>
<summary>What are the control plane and data plane of a service mesh?</summary>

The data plane is the set of proxies (sidecars, or ztunnel and waypoint proxies in ambient mode) that carry the traffic and enforce policy and telemetry. The control plane (Istio's `istiod`, Linkerd's control components) watches the cluster, issues workload certificates and distributes configuration to the proxies.

</details>

<details>
<summary>How does a mesh provide mTLS without changing application code?</summary>

Traffic is transparently redirected through a proxy next to the app. The control plane's certificate authority issues each workload a short-lived certificate tied to its ServiceAccount identity (SPIFFE ID). The proxies perform the mutual TLS handshake, encrypt the traffic and verify the peer's identity, while the app talks plain TCP or HTTP to its local proxy.

</details>

<details>
<summary>What is the difference between sidecar and ambient mode in Istio?</summary>

Sidecar mode injects an Envoy proxy into every Pod, giving full L7 features everywhere at a higher resource cost and with restarts needed for injection. Ambient mode uses a per-node ztunnel for L4 features (mTLS, identity, basic authorization) and optional waypoint proxies for L7 features only where needed, with lower overhead and no Pod restarts. Ambient has been GA since Istio 1.24.

</details>

<details>
<summary>How would you do a canary release of 10% traffic to v2 using a mesh?</summary>

Define subsets for the v1 and v2 Pods (DestinationRule), then a VirtualService with weighted routes of 90 to v1 and 10 to v2, or use a Gateway API HTTPRoute with `backendRefs` weights. Watch error rate and latency in mesh metrics, then raise the weight gradually or set it back to 0 to roll back, with no changes to the Deployments.

</details>

<details>
<summary>Name three situations where you should not adopt a service mesh.</summary>

When you have only a few services or a monolith, when you only need pod-to-pod encryption (a CNI with WireGuard encryption is simpler), or when you only need canary rollouts (Argo Rollouts or Gateway API weights may suffice). More generally, when the team cannot afford the operational complexity and resource overhead for the benefits needed.

</details>

<details>
<summary>Why can mesh retries be dangerous?</summary>

Retrying non-idempotent requests can repeat side effects such as double charges, and retries at multiple layers (client, mesh, upstream) multiply load on an already failing service, producing a retry storm. Limit retries to idempotent operations, cap attempts, use per-try timeouts and a retry budget.

</details>

## Related

- [[kubernetes-basics]] for the Pods, Services and control plane a mesh builds on
- [[kubernetes-networking-storage]] for Services, Ingress and NetworkPolicies, the non-mesh alternatives
- [[k8s-workloads-config]] for the Deployments and probes that meshed Pods rely on
- [[deployment-strategies]] for canary and blue-green patterns a mesh can implement
- [[opentelemetry]] for tracing and context propagation that complement mesh telemetry
- [[prometheus-grafana]] for scraping and graphing mesh metrics
- [[security-devsecops]] for zero-trust and identity-based security
