---
title: "API gateways, service discovery and service mesh"
summary: "How clients reach many backend services: gateway duties, BFF, gateway types, client-side vs server-side discovery, DNS, Consul, Kubernetes, health checks, and sidecar service meshes."
parent: null
order: 80
level: intermediate
tags: [system-design, api-gateway, microservices, service-discovery]
updated: 2026-12-09
sources:
  - https://microservices.io/patterns/apigateway.html
  - https://microservices.io/patterns/client-side-discovery.html
  - https://developer.hashicorp.com/consul/docs/concepts/service-discovery
  - https://kubernetes.io/docs/concepts/services-networking/service/
  - https://kubernetes.io/docs/concepts/services-networking/gateway/
  - https://istio.io/latest/docs/ops/deployment/architecture/
---

## TL;DR

An **API gateway** is the single front door that receives client traffic and routes it to the right internal service, handling cross-cutting work (auth, rate limits, TLS, routing). **Service discovery** answers "where is service X right now?" when instances start, die and move constantly. A **service mesh** pushes service-to-service concerns (mTLS, retries, telemetry) into sidecar proxies so application code does not carry them.

## Explained simply

### The problem, before any jargon

Start with a shop that has one counter. A customer walks in, asks for something, and gets it. Now split the shop into 40 small specialist shops (orders, users, payments, search), each run by its own team, each starting and stopping all day. That is a **microservices** system: many small, independently deployed services instead of one big program.

Three headaches appear at once.

1. A phone app should not need to know the addresses, ports and protocols of 40 internal services. It wants one door to knock on.
2. The services move. Autoscaling adds copies, deploys replace them, crashes remove them, and the IP addresses change every few minutes. Someone must keep an up-to-date list of "who is where right now".
3. Every service needs the same plumbing: timeouts, retries, encryption, metrics. Copying that into 40 codebases in several languages is expensive.

Three tools solve these in turn: the **API gateway**, **service discovery**, and the **service mesh**.

### The picture to keep in your head

Think of a hotel.

- The **front desk** is the **API gateway**. Guests (clients) never wander into the kitchens. They talk to the desk, which checks their key card (authentication), enforces house rules (rate limits), and phones the right department (routing). It handles **north-south** traffic: requests coming in from outside.
- The **staff directory** is the **service registry**, and keeping it current is **service discovery**. Staff clock in when their shift starts (**register**) and out when it ends (**deregister**). If someone stops responding, their name is struck off (a **health check**). The question it answers: "who is on duty in housekeeping right now?"
- A rule that every staff-to-staff phone call is on a **secure line**, logged, and retried if the other person does not pick up is the **service mesh**. It handles **east-west** traffic: calls between internal services.

Where the analogy breaks: the front desk in software should stay thin. If you put business rules (pricing, order logic) in the gateway, it becomes a bottleneck that every team must edit.

### Step by step: one request through the system

A mobile app calls `GET /orders/42`. Follow it.

1. The app sends HTTPS to `api.example.com`. This is the gateway's public address, and the gateway **terminates TLS** (decrypts the traffic at the edge).
2. The gateway checks the token in the request. It is valid, so the gateway passes the user's identity downstream in a header, so the internal services do not have to check again.
3. The gateway checks the rate limit: this key has used 12 of its 60 requests this minute. Allowed.
4. The path `/orders/*` maps to the orders service. The gateway needs an actual address.
5. It asks the registry (or uses cluster DNS): "where is orders?" The registry holds a list such as `10.0.1.4:8080` and `10.0.1.9:8080`, both recently confirmed alive by **heartbeats** (small "I'm still here" messages an instance sends on a schedule).
6. It picks one, say `10.0.1.9`, and forwards the request.
7. The orders service needs the customer's name, so it calls the users service. This is east-west traffic. It looks up `users` the same way, through the registry.
8. The reply flows back through the gateway, which can add a trace ID and log the request, then reaches the phone.

If instance `10.0.1.4` had crashed one minute ago, its heartbeat would stop, the registry would drop it after a short timeout, and no new request would go there.

### Two ways to look up an address

- **Client-side discovery.** The caller asks the registry, gets the whole list, and chooses an instance itself. Good: no extra hop and smart choices (nearest zone, lowest latency). Bad: every client in every language needs this logic.
- **Server-side discovery.** The caller sends to one stable address (a load balancer or router), and that component checks the registry. Good: clients stay simple. Bad: one extra hop and one more component to scale. Kubernetes Services work this way: a stable virtual address in front of changing pods, with built-in DNS names like `orders.default.svc.cluster.local`.

Plain **DNS** also works, but caching can delay failover: clients may keep using an old address after the TTL (time to live) expires. Registries also face a trade-off. A strict one (Consul, etcd) may refuse to answer during a network split. A lenient one (Eureka) may return a dead instance. Either way, callers should use timeouts and retries.

### Gateways come in several kinds

A **reverse proxy** (NGINX, HAProxy, Envoy) just forwards. A full **edge API gateway** (Kong, AWS API Gateway) adds keys, quotas, plugins and a developer portal. A **Backend for Frontend (BFF)** is one gateway per client type: the mobile app and the web app often need different payloads, so each gets its own shaped door, at the cost of some duplicated code. Run several gateway instances behind a load balancer and keep them stateless (store rate-limit counters in Redis, not in local memory), or the gateway becomes a single point of failure.

### What the mesh adds

A **service mesh** puts a small proxy, called a **sidecar**, next to every service instance. All traffic in and out goes through it, so the app just talks to `localhost`. The **data plane** (the proxies) carries the traffic, and the **control plane** configures them. You get automatic **mTLS** (mutual TLS: both sides prove their identity with certificates), retries, timeouts, circuit breaking, canary traffic splitting and metrics, without changing app code. The cost is extra CPU and memory, roughly a millisecond or less per hop, and operational complexity. Adopt it when you have many services and a real need.

### How to spot it

- Clients hard-coding internal addresses: you need a gateway.
- Config files listing IPs that go stale after each deploy: you need discovery.
- Retry and TLS code copy-pasted across services: consider a mesh.
- Business logic creeping into the gateway: move it back out.

## Core idea

### Why these three exist

With a monolith, a client calls one host. With dozens of **microservices** (small independently deployed services), three problems appear:

1. Clients should not know about 40 internal services, their ports or their protocols. The gateway hides that.
2. Instances are ephemeral: autoscaling, rolling deploys and crashes change IP addresses every few minutes. Discovery tracks them.
3. Every service needs retries, timeouts, encryption and metrics. Copying that into each language and codebase is costly. A mesh centralises it.

Traffic direction is the useful split: **north-south** traffic enters the system from outside (gateway), **east-west** traffic flows between internal services (discovery and mesh).

```mermaid
flowchart LR
  C["Clients"] --> G["API Gateway"]
  G --> A["Orders service"]
  G --> B["Users service"]
  A -->|east-west| B
  A --> R[("Registry / DNS")]
  B --> R
```

### API gateway duties

- **Routing and composition**: map `/orders/*` to the orders service; optionally aggregate several calls into one response.
- **Authentication and authorization**: validate JWTs or API keys once at the edge, pass identity downstream in a header.
- **TLS termination**: decrypt HTTPS at the edge (see [[backend/web-servers-reverse-proxies]]).
- **Rate limiting and quotas**: per key, per IP, per plan (see [[design-rate-limiter]]).
- **Protocol translation**: REST outside, gRPC inside; WebSocket upgrade; GraphQL to REST.
- **Caching, compression, request/response transformation**.
- **Observability**: access logs, metrics, trace ID injection.
- **Resilience**: timeouts, circuit breaking, load shedding.
- **Versioning and canary routing**: send 5% of traffic to v2.

The gateway should stay thin. Business logic in the gateway turns it into a distributed monolith and a team bottleneck.

### Gateway-related patterns and kinds

| Kind | What it is | Example | When to use |
| --- | --- | --- | --- |
| Reverse proxy / load balancer | Forwards by host or path, little API awareness | NGINX, HAProxy, Envoy | Simple routing and TLS |
| Edge API gateway | Full API management: auth, quotas, plugins, developer portal | Kong, Apigee, AWS API Gateway, Azure APIM, Tyk | Public APIs with consumers and plans |
| Kubernetes ingress / Gateway API | Cluster entry configured by Kubernetes resources | Ingress controllers, `Gateway` and `HTTPRoute` resources | K8s clusters; Gateway API is the successor to Ingress |
| Backend for Frontend (BFF) | One gateway per client type, shaped to that client's needs | Mobile BFF, web BFF | Different clients need different payloads |
| Aggregation / orchestration gateway | Composes many calls into one response | GraphQL gateway, custom aggregator | Reduce chatty mobile calls |
| Internal gateway | Gateway between domains inside a company | Platform gateway | Partner and cross-team APIs |
| Serverless / managed gateway | Pay-per-request, integrates with functions | AWS API Gateway, Cloudflare Workers | Low or spiky traffic |

**BFF** (Backend for Frontend) deserves emphasis: a single general gateway ends up as a compromise for web, mobile and partners. A BFF per experience lets each team change its own payloads and auth flows without coordinating. The cost is duplicated code, so share libraries, not logic.

Single point of failure: run several gateway instances behind a load balancer ([[load-balancing]]) across availability zones, and keep them stateless (rate-limit counters in Redis, not local memory).

### Service discovery

A **service registry** is a database of live instances: `orders -> [10.0.1.4:8080, 10.0.1.9:8080]`. Instances **register** on start and **deregister** on shutdown; **health checks** (active probes, or **heartbeats** where the instance renews a lease) remove dead ones.

Registration styles:

- **Self-registration**: the service registers itself (Eureka client, Consul agent API call).
- **Third-party registration**: a separate agent or platform watches the runtime and registers instances (Kubernetes control plane, Registrator, ECS).

Lookup styles:

**Client-side discovery.** The caller queries the registry, gets the list, and chooses an instance itself with a load-balancing algorithm.

```mermaid
sequenceDiagram
  participant C as Caller
  participant R as Registry
  participant S1 as Instance A
  C->>R: lookup orders
  R-->>C: A, B, C
  C->>S1: request (picked locally)
```

Pros: no extra hop, smart balancing (latency-aware, zone-aware). Cons: discovery and balancing logic in every client and language (Netflix Eureka with Ribbon, gRPC client-side load balancing).

**Server-side discovery.** The caller sends to a stable address (a load balancer or router); that component consults the registry. Pros: clients stay simple. Cons: extra hop and one more component to scale (AWS ELB with ECS, Kubernetes Services, NGINX).

### Discovery mechanisms

| Mechanism | How it works | Strengths | Weaknesses |
| --- | --- | --- | --- |
| DNS (A/SRV records) | Name resolves to instance IPs | Universal, no client library | TTL caching delays failover; clients may cache forever; limited health awareness |
| Consul | Agents on each node, health checks, KV store, DNS and HTTP API, Raft consensus among servers | Rich health checks, multi-datacenter | You run and secure a cluster |
| etcd / ZooKeeper | Strongly consistent key-value stores with watches and leases | Reliable coordination primitives | Not a full discovery product by themselves |
| Eureka | AP registry with heartbeats and self-preservation | Favours availability during partitions | Eventually consistent, JVM-centric |
| Kubernetes Services | `ClusterIP` virtual IP plus kube-proxy (iptables or IPVS) or eBPF; **headless** Service returns pod IPs directly; CoreDNS names like `orders.default.svc.cluster.local` | Built in, no code | Cluster scope; see [[devops/kubernetes-networking-storage]] |
| Cloud-native (AWS Cloud Map, Service Connect) | Managed registry | No ops | Vendor lock-in |

Registries face the CAP trade-off ([[backend/distributed-systems-cap]]): a CP registry (etcd, Consul) may refuse answers during a partition; an AP registry (Eureka) may return stale instances, so clients must tolerate calling a dead one (retries, timeouts).

### Service mesh

A **service mesh** adds a **data plane** (proxies that carry traffic) and a **control plane** (configures them) for east-west traffic.

- **Sidecar model**: each pod gets an Envoy (Istio, Linkerd uses its own Rust proxy) that intercepts all inbound and outbound traffic. The app talks to `localhost`.
- **Sidecarless / ambient**: Istio ambient mode uses a per-node proxy (ztunnel) for L4 security and optional waypoint proxies for L7, cutting per-pod overhead. Cilium does similar with eBPF.
- **Capabilities**: automatic **mTLS** (mutual TLS, both sides present certificates) with identity per workload, retries and timeouts, circuit breaking, traffic splitting for canaries, fault injection, golden-signal metrics and traces.

```mermaid
flowchart LR
  subgraph PodA
    A1["App A"] --> P1["Sidecar proxy"]
  end
  subgraph PodB
    P2["Sidecar proxy"] --> B1["App B"]
  end
  P1 -->|mTLS| P2
  CP["Control plane"] -.-> P1
  CP -.-> P2
```

Cost: extra CPU, memory and about a millisecond or less per hop, plus operational complexity. For deeper operations see [[devops/service-mesh]].

### Gateway vs mesh vs discovery

| Concern | API gateway | Service discovery | Service mesh |
| --- | --- | --- | --- |
| Traffic | North-south | Both | East-west |
| Audience | External clients | Any caller | Internal services |
| Solves | One entrance, edge policy | Finding instances | Secure, observable calls |
| Lives in | Edge cluster | Registry / DNS | Sidecars + control plane |

## Example

### Kong-style declarative gateway config

```yaml
# declarative config: route /orders to the orders service, require an API key, rate limit
_format_version: "3.0"
services:
  - name: orders
    url: http://orders.default.svc.cluster.local:8080   # discovered via Kubernetes DNS
    routes:
      - name: orders-route
        paths: ["/orders"]
    plugins:
      - name: key-auth
      - name: rate-limiting
        config: { minute: 60, policy: local }
```

### Kubernetes Gateway API routing with a canary

```yaml
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata: { name: orders }
spec:
  parentRefs: [{ name: public-gateway }]
  rules:
    - matches: [{ path: { type: PathPrefix, value: /orders } }]
      backendRefs:
        - { name: orders-v1, port: 8080, weight: 95 }   # 95% stable
        - { name: orders-v2, port: 8080, weight: 5 }    # 5% canary
```

### Client-side discovery with Consul

```bash
# register-and-query a service via the local Consul agent
$ curl -s $CONSUL_ADDR/v1/health/service/orders?passing | jq '.[].Service | "\(.Address):\(.Port)"'
"10.0.1.4:8080"
"10.0.1.9:8080"
$ dig @127.0.0.1 -p 8600 orders.service.consul +short
10.0.1.4
10.0.1.9
```

Only instances with passing health checks appear, so the caller never receives a failed node (apart from the interval between failure and the next check).

## Pitfalls

- Putting business logic into the gateway. Keep it to routing and cross-cutting policy.
- Single gateway instance, or gateway state held locally. Make it stateless and replicated.
- Relying on DNS TTLs for fast failover. Resolvers and JVMs cache aggressively; set TTLs low and configure client resolver caches.
- No timeouts or retry budgets at the gateway, causing retry storms ([[idempotency-exactly-once]]).
- Trusting internal traffic: without mTLS or network policy, a breached pod can call anything.
- Adopting a full mesh for 5 services. Start with libraries or the platform's built-in features.
- Stale registry entries from crashed instances that never deregistered. Use TTL leases, not manual deregistration only.
- Gateway adding a latency hop on every request without caching or connection reuse.

> **Note:** Gateway, load balancer and reverse proxy overlap. Many products (Envoy, NGINX) do all three; the difference is how much API-management logic (keys, plans, portals) is built in.

## Revision questions

<details>
<summary>What does an API gateway do, and what should it not do?</summary>

It routes and applies cross-cutting policy: authentication, rate limiting, TLS termination, protocol translation, caching, logging and canary routing. It should not hold domain business logic, since that couples teams to one deployment and makes the gateway a bottleneck and single point of failure.

</details>

<details>
<summary>Compare client-side and server-side service discovery.</summary>

Client-side: the caller queries the registry and balances load itself; no extra hop and smarter balancing, but discovery logic lives in every client. Server-side: the caller hits a stable load balancer or router that queries the registry; clients are simple but there is an extra hop and component to run. Kubernetes Services are server-side; gRPC with a resolver is client-side.

</details>

<details>
<summary>Why is DNS alone often a weak service-discovery solution?</summary>

DNS caching and TTLs delay failover, many clients cache lookups indefinitely, it carries no health or load information in standard A records, and it cannot do per-request balancing across instances well. It works for coarse discovery (often combined with health-checked records) but dynamic fleets benefit from a registry or a platform like Kubernetes.

</details>

<details>
<summary>What is the BFF pattern and why use it?</summary>

Backend for Frontend means one tailored gateway per client type (web, mobile, partner). Each shapes responses and auth for its client, lets the frontend team own it, and avoids a lowest-common-denominator API. The downside is some duplicated code and more services to run.

</details>

<details>
<summary>What problems does a service mesh solve, and what does it cost?</summary>

It gives uniform mTLS identity, retries, timeouts, traffic shifting and telemetry for east-west traffic without changing application code, through sidecar or per-node proxies managed by a control plane. Costs: added CPU and memory, a little latency per hop, new failure modes and operational complexity; ambient or eBPF designs reduce but do not remove it.

</details>

<details>
<summary>How would a CP registry like etcd behave differently from an AP one like Eureka during a network partition?</summary>

A CP registry will refuse writes or reads on the minority side to avoid inconsistency, so some services cannot discover or register. An AP registry keeps answering, possibly with stale entries, so clients may call dead instances and must use timeouts and retries. Choose by whether wrong answers or no answers hurt more.

</details>

## Related

- [[load-balancing]] for the algorithms gateways and clients use
- [[devops/service-mesh]] for operating Istio, Linkerd and mTLS in practice
- [[design-rate-limiter]] for the rate limiting a gateway applies
- [[backend/architecture-styles]] for microservices versus monolith
- [[backend/resilience-patterns]] for circuit breakers and retries
- [[idempotency-exactly-once]] for safe retries through gateways
- [[backend/rate-limiting]] for the algorithms behind gateway quotas
- [[devops/kubernetes-networking-storage]] for Services, Ingress and DNS in Kubernetes
