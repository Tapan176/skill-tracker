---
title: "Load balancing"
summary: "Distributing traffic across servers: L4 vs L7, balancing algorithms (round robin, least connections, consistent hash, power of two choices), health checks, sticky sessions, TLS termination and global load balancing."
parent: scalability-basics
order: 10
level: intermediate
tags: [system-design, load-balancing, networking]
updated: 2026-12-09
sources:
  - https://nginx.org/en/docs/http/load_balancing.html
  - https://www.haproxy.com/documentation/haproxy-configuration-tutorials/load-balancing/
  - https://docs.aws.amazon.com/elasticloadbalancing/latest/userguide/what-is-load-balancing.html
  - https://www.eecs.harvard.edu/~michaelm/postscripts/tpds2001.pdf
  - https://envoyproxy.io/docs/envoy/latest/intro/arch_overview/upstream/load_balancing/overview
---

## TL;DR

A **load balancer** (LB) sits in front of a pool of servers, spreads incoming requests across them, detects failures with health checks and hides the pool behind one address. **Layer 4** balancers route on IP and port (fast, protocol-agnostic); **Layer 7** balancers read HTTP and can route by path, header or cookie. Choice of algorithm (round robin, least connections, hashing, power of two choices) matters when requests differ in cost. Global load balancing steers users to the nearest healthy region.

## Explained simply

### The problem, before any jargon

One web server can handle only so many requests, and if it crashes your site is down. The obvious fix is to run several identical servers. But now users need a single address to visit, something has to decide which server gets each request, and something has to notice when a server dies and stop sending it traffic.

That "something" is a **load balancer** (LB). It sits in front of a **pool** of servers, hides them behind one address, spreads requests across them, and removes broken servers. It is what makes adding more servers (horizontal scaling) actually work.

### The picture to keep in your head

Picture a supermarket with ten checkouts and one person at the entrance pointing each arriving shopper to a lane.

- The **greeter** is the load balancer. The **checkouts** are the backend servers. The **shoppers** are requests.
- **Round robin** is pointing to lane 1, then 2, then 3, and starting over. Fair, but blind: it ignores that one shopper has a trolley of 200 items.
- **Least connections** is pointing to the shortest queue.
- A **health check** is the greeter glancing at each lane to see if the cashier is still there. If a checkout closes, shoppers are no longer sent to it.
- **Draining** is when a cashier going home finishes their current customers but accepts no new ones.
- A **sticky session** is "always send this shopper back to the same cashier", needed when that cashier holds something personal, like a half-finished order held in memory.

Where the analogy breaks: the greeter is itself a single point of failure. In real systems you run two or more load balancers, or use a managed cloud one that is redundant internally.

### Step by step: three servers, one slow request

Servers A, B and C. Requests arrive one at a time. R1 is slow (a big report that keeps its server busy for a long time). R2 to R6 are quick and finish before the next arrives.

**Round robin** (A, B, C, A, B, C):

| Request | Goes to | Why |
| --- | --- | --- |
| R1 (slow) | A | first in the cycle |
| R2 | B | next in the cycle |
| R3 | C | next |
| R4 | A | turn comes back to A, still busy with R1, so R4 waits |
| R5 | B | fine |
| R6 | C | fine |

R4 got unlucky because round robin ignored that A was stuck.

**Least connections** (pick the server with the fewest active requests; ties go to the first):

| Request | Active (A, B, C) | Goes to |
| --- | --- | --- |
| R1 (slow) | 0, 0, 0 | A |
| R2 | 1, 0, 0 | B |
| R3 (B finished R2) | 1, 0, 0 | B |
| R4 | 1, 0, 0 | B |
| R5 | 1, 0, 0 | B |

A holds R1, so nobody else is queued behind it. (In reality B and C would share the load as counts change; the point is that A is avoided.)

**Power of two choices** is a clever middle path. Pick two servers at random, and send the request to the less loaded one. If A has 12 active requests and B has 5, it goes to B. It performs almost as well as always picking the globally least-loaded server, but with a big advantage when many load balancers are running: they do not all rush to the same "emptiest" server at the same moment (the **herd effect**).

### Layer 4 versus layer 7

These "layers" come from the network model. **Layer 4** is the transport layer: the balancer sees only IP addresses and ports, and routes each connection. It is very fast and works for any protocol (databases, game servers). **Layer 7** is the application layer: the balancer reads the full HTTP request, so it can route by path (`/api/*` to one pool, `/static/*` to another), by header or by cookie, and can retry, rewrite headers, handle WebSockets and **terminate TLS** (decrypt HTTPS at the edge so backends receive plain HTTP, and certificates are managed in one place). It costs more CPU. Many designs chain them: L4 in front for raw speed and failover, L7 behind for smart routing. Because the backend now sees the LB's address, the original client IP is passed along in a header such as `X-Forwarded-For`.

### How the balancer knows who is healthy

- **Passive checks** watch real traffic: if a server returns many errors or timeouts, eject it.
- **Active checks** probe on a schedule, for example `GET /healthz` expecting a 200. Use thresholds (say 3 failures to mark down, 2 successes to mark up) so a server does not flap in and out.
- **Slow start** ramps traffic to a new server gradually, so a cold cache does not knock it over.
- Keep checks **shallow**. A check that queries the database will mark every server down when the database is slow, turning a small problem into a total outage.

### Sticky sessions and when to avoid them

Stickiness (by cookie, or by hashing the client IP) pins a user to one server. It causes uneven load, lost sessions if that server dies, and awkward deploys. The better fix is **stateless** servers that keep sessions in shared storage like Redis. Stickiness is justified for long-lived connections such as WebSockets.

### Across the world

**Global load balancing** spreads traffic over regions. Geo-aware DNS returns the nearest healthy region (failover limited by DNS caching). **Anycast** announces the same IP from many places and the network sends each user to the closest. Plan capacity so the surviving regions can absorb a failed region's traffic.

### How you will use this

- Similar servers and similar requests: round robin or random is enough.
- Long or uneven requests: least connections or power of two choices.
- Cache servers: hash on a key, using [[consistent-hashing]] so adding a server does not reshuffle everything.
- Deploys and scale-in: drain connections first.
- Symptoms to check: one server hot while others idle (algorithm or stickiness), whole pool marked down at once (health check too deep), users losing sessions (stickiness plus a dead server).

## Core idea

### What a load balancer does

1. **Distribute** requests so no server is overloaded.
2. **Detect failure** and stop sending traffic to unhealthy servers.
3. **Provide a stable endpoint**, so servers can be added, removed or replaced behind it.
4. Often **terminate TLS**, compress, rate-limit, route and observe traffic.

It makes horizontal scaling possible ([[scalability-basics]]), but the LB itself must not become a SPOF, so production setups run redundant LBs (active-passive with a floating IP, or active-active behind DNS or anycast, or a managed cloud LB which is redundant internally).

### Layer 4 vs Layer 7

The "layers" come from the OSI model (see [[networking/network-models]]). **Layer 4** is the transport layer (TCP/UDP), **Layer 7** is the application layer (HTTP, gRPC).

```mermaid
flowchart LR
  C["Client"] --> L4["L4 LB<br/>sees IP + port"]
  L4 --> S1["Server"]
  C2["Client"] --> L7["L7 LB<br/>sees URL, headers, cookies"]
  L7 -->|"/api/*"| API["API pool"]
  L7 -->|"/static/*"| ST["Static pool"]
```

| Aspect | L4 (transport) | L7 (application) |
| --- | --- | --- |
| Sees | Source and destination IP and port | Full HTTP request (path, host, headers, cookies) |
| Routing | Per connection | Per request |
| Cost and speed | Very fast, low CPU | More CPU (parses, often terminates TLS) |
| TLS | Usually passes through (or terminates in some products) | Typically terminates TLS |
| Features | Simple balancing, DDoS absorption, non-HTTP protocols (databases, game servers) | Path and host routing, header rewriting, canary and A/B routing, auth, retries, WebSocket upgrade, HTTP/2 multiplexing to backends |
| Examples | AWS Network Load Balancer, HAProxy in TCP mode, LVS, Maglev | AWS Application Load Balancer, NGINX, Envoy, HAProxy HTTP mode, Traefik |

Many designs chain them: an L4 tier in front for raw throughput and failover, an L7 tier behind it for smart routing. See [[backend/web-servers-reverse-proxies]] and [[devops/nginx-load-balancing]] for configuration.

### How requests are forwarded

- **Proxy mode (most L7, many L4)**: the LB terminates the client connection and opens a new one to the backend. The backend sees the LB's address; the original client IP is passed in headers (`X-Forwarded-For`, or the PROXY protocol for TCP). Responses return through the LB.
- **Direct server return (DSR)**: the LB rewrites only the destination MAC, the server replies directly to the client. Responses bypass the LB, which is valuable for asymmetric traffic (small requests, huge responses such as video). Needs L2 adjacency or tunnelling.
- **DNS-based**: DNS returns several A records or varies the answer. Cheap and global but crude: clients cache answers, so failover is bounded by TTL and clients may pick any address.

### Balancing algorithms

| Algorithm | How it picks | Good for | Weakness |
| --- | --- | --- | --- |
| **Round robin** | Cycle through servers in order | Similar servers, similar request cost | Ignores load; one slow request type can pile up |
| **Weighted round robin** | Round robin with proportions | Mixed hardware sizes, canary (5% to new version) | Static weights |
| **Random** | Pick uniformly | Stateless and simple | Short-term imbalance |
| **Least connections** | Server with fewest active connections | Long-lived or variable-cost requests | Needs shared counters per LB; many LBs each see only local state |
| **Least response time** | Lowest latency, often combined with connections | Heterogeneous backends | Needs measurement; can herd |
| **IP hash / hash on key** | hash(client IP or key) mod N | Cache affinity, sticky behaviour without cookies | Rebalances massively if N changes (use [[consistent-hashing]]) |
| **Consistent hash** | Ring or rendezvous on a key | Cache servers, sharded stateful backends | Hot keys overload one node |
| **Power of two choices (P2C)** | Pick 2 random servers, send to the less loaded | Large fleets, many LBs, almost as good as global least-loaded | Needs a load signal |

#### Power of two choices

If you assign each of n requests to a uniformly random server out of n, the most loaded server gets about log n / log log n requests. If you instead sample **two** random servers and choose the less loaded, the maximum load drops to about log log n, an exponential improvement (Mitzenmacher's result). In practice this means: you do not need global knowledge of every server's load, which is hard with many LBs and thousands of backends. Envoy's `least_request` policy and NGINX's `random two least_conn` use this idea.

```mermaid
flowchart LR
  R["Request"] --> P["Sample 2 random servers"]
  P --> A["Server A: 12 active"]
  P --> B["Server B: 5 active"]
  A --> D{"Compare"}
  B --> D
  D --> W["Send to B"]
```

#### Why not always "least connections"?

With many independent LB instances each tracking only their own connections, they all see the same "least loaded" server after a change and send a burst to it at once (the **herd effect**). Randomised choices like P2C avoid synchronised stampedes.

### Health checks

An LB must know which backends can serve traffic.

- **Passive checks**: observe real traffic (errors, timeouts) and eject a server after a threshold (**outlier detection** or circuit breaking).
- **Active checks**: the LB probes periodically. A TCP check only proves the port opens; an HTTP check (`GET /healthz` expecting 200) proves more; a **deep** check that queries the database proves more still but risks cascading failure.
- Use thresholds (for example 3 failures to mark down, 2 successes to mark up) and an interval of seconds, to avoid flapping.
- **Connection draining** (deregistration delay): when removing a server for deploys or scale-in, stop new requests but let in-flight ones finish.
- **Slow start**: ramp traffic to a new server gradually so cold caches and JIT warm-up do not make it fail.

Separate **liveness** (the process is alive; if it fails, restart) from **readiness** (it can take traffic now). Kubernetes models exactly this; see [[devops/kubernetes-networking-storage]].

> A deep health check that fails whenever a shared dependency is slow will make the LB remove every server at once and turn a partial degradation into a total outage. Prefer shallow readiness checks plus separate dependency monitoring.

### Sticky sessions (session affinity)

Sometimes a client must hit the same backend: in-memory sessions, a WebSocket, an upload, a warm per-user cache. Methods:

- **Cookie-based**: the LB sets a cookie naming the backend (L7 only). Accurate.
- **Source IP hash**: simple, but many users behind one NAT share an IP and skew load; mobile clients change IPs.
- **Consistent hash on a header or id** for cache affinity.

Drawbacks: uneven load, lost sessions if the server dies, harder deploys and autoscaling. The better fix is stateless services with shared session storage ([[scalability-basics]]). Use stickiness only for long-lived connections like WebSockets (see [[backend/websockets-realtime]]), where the connection itself is the stickiness.

### TLS termination

The LB decrypts HTTPS at the edge: central certificate management, offloaded CPU, ability to inspect HTTP for L7 routing. Backends then receive plain HTTP inside the private network, or re-encrypt (TLS to backends, or mTLS in a service mesh; see [[devops/service-mesh]]). **TLS passthrough** forwards encrypted bytes unchanged (L4), so the LB cannot route on HTTP but end-to-end encryption is preserved.

### Global load balancing (GSLB)

Within one region, an LB spreads across servers. **Global server load balancing** spreads across regions or data centres. Mechanisms:

- **Geo or latency-based DNS** (for example Route 53 latency routing, Cloudflare load balancing): DNS returns the nearest or fastest healthy region. Failover is limited by DNS TTL and resolver caching.
- **Anycast**: the same IP address is announced from many locations through BGP; the network routes each user to the nearest. Used by CDNs and public DNS; failover is as fast as BGP withdrawal (seconds to minutes) and does not depend on DNS TTLs. See [[networking/routing-and-bgp]].
- **Health-aware failover**: remove a region from answers when its health checks fail; weights allow gradual shifts for migrations.

```mermaid
flowchart TB
  U["User in Europe"] --> DNS["GSLB / geo DNS or anycast"]
  DNS -->|"nearest healthy"| EU["Region eu-west<br/>regional LB + servers"]
  DNS -.->|"failover"| US["Region us-east"]
```

Caveats: data locality (the nearest region needs the user's data), replication lag between regions ([[replication]]), and capacity: when one region fails, the others must absorb its traffic (N+1 capacity planning).

### Load balancer redundancy and scale

- **Managed cloud LBs** (AWS ALB/NLB, Google Cloud Load Balancing, Azure Load Balancer) scale and replicate themselves.
- **Self-managed**: pair with VRRP/keepalived for a floating IP, or run many LBs behind ECMP routing (equal-cost multipath), which spreads flows across LBs in the network. Google's Maglev uses ECMP plus consistent hashing so that any LB sends a given flow to the same backend even though LBs are stateless.
- **Client-side load balancing**: the client library (gRPC, service-mesh sidecar) picks the backend from a service registry, removing a hop; see [[api-gateway-service-discovery]].

## Example

### NGINX as an L7 load balancer with health handling

```nginx
# /etc/nginx/conf.d/app.conf (open-source NGINX)
upstream app_pool {
    least_conn;                          # or: random two least_conn;
    server 10.0.1.11:8080 max_fails=3 fail_timeout=10s;   # passive health check
    server 10.0.1.12:8080 max_fails=3 fail_timeout=10s;
    server 10.0.1.13:8080 weight=2;      # larger machine gets twice the share
    server 10.0.1.14:8080 backup;        # used only if the others are down
    keepalive 64;                        # reuse upstream connections
}

server {
    listen 443 ssl;
    server_name example.com;
    ssl_certificate     /etc/ssl/certs/example.crt;
    ssl_certificate_key /etc/ssl/private/example.key;

    location /api/ {
        proxy_pass http://app_pool;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header Host $host;
        proxy_next_upstream error timeout http_502 http_503;   # retry idempotent failures
    }
}
```

Open-source NGINX does passive checks; active health checks are an NGINX Plus feature. HAProxy and Envoy support active checks in their open-source editions.

### Simulating algorithms (Python)

```python
import random
from collections import Counter

N, REQUESTS = 50, 200_000
random.seed(1)

def max_load(strategy):
    load = [0] * N
    for _ in range(REQUESTS):
        i = strategy(load)
        load[i] += 1
    return max(load) - REQUESTS / N      # how far the busiest server is above average

def uniform_random(load):
    return random.randrange(N)

def p2c(load):
    a, b = random.randrange(N), random.randrange(N)
    return a if load[a] <= load[b] else b

print("random excess :", round(max_load(uniform_random)))
print("p2c excess    :", round(max_load(p2c)))
# Typical output (varies by seed): random excess ~ 100+, p2c excess ~ 2 to 4
```

Pure random drifts, while sampling two and picking the lighter keeps every server within a few requests of the average, and needs only two load lookups per request.

### Health check endpoint (TypeScript, Express)

```typescript
import express from "express";
const app = express();
let ready = false;                       // flipped after warm-up

app.get("/livez", (_req, res) => res.status(200).send("ok"));   // process is up
app.get("/readyz", (_req, res) => {      // LB uses this
  res.status(ready ? 200 : 503).send(ready ? "ready" : "starting");
});

process.on("SIGTERM", () => {            // drain on deploy
  ready = false;                         // LB stops sending new requests
  setTimeout(() => process.exit(0), 15_000);  // let in-flight finish
});

app.listen(8080, () => { ready = true; });
```

## Pitfalls

- **LB as a SPOF.** A single self-managed LB instance defeats redundancy in the tier behind it.
- **Round robin with uneven requests.** One slow endpoint pins a server while others idle. Use least-connections or P2C for variable-cost work.
- **Losing the client IP.** Behind a proxy, `remote_addr` is the LB. Trust `X-Forwarded-For` only from known LB addresses, or spoofing breaks rate limiting and audit logs.
- **Deep health checks causing outages.** Failing every backend because the shared database is slow removes all capacity.
- **No connection draining.** Deploys that kill servers abruptly break in-flight requests and uploads.
- **Retries amplifying overload.** Automatic retries to other backends on timeout can multiply load; use retry budgets and only retry idempotent requests ([[idempotency-exactly-once]]).
- **Hash mod N for affinity.** Adding one server remaps most keys. Use consistent hashing.
- **DNS failover assumptions.** DNS TTLs are advisory; some resolvers and clients cache longer, so DNS alone gives slow, uneven failover.

> **Note:** Layer 7 LBs terminate and re-originate connections, so long-lived streams (WebSockets, gRPC streaming) need idle timeouts set consistently on the LB, proxies and servers, or connections are cut silently.

## Revision questions

<details>
<summary>What is the difference between an L4 and an L7 load balancer, and when would you choose each?</summary>

L4 balances TCP/UDP connections using IP and port; it is fast and protocol-agnostic, ideal for databases, raw TCP, and very high throughput. L7 understands HTTP and can route by host, path, header or cookie, terminate TLS, retry and do canary releases, at higher CPU cost. Web APIs usually use L7; large setups often put L4 in front of an L7 tier.

</details>

<details>
<summary>Compare round robin, least connections and power of two choices.</summary>

Round robin is simple but ignores load, which is fine for uniform requests. Least connections adapts to variable request duration but needs accurate load data and can herd when many LBs act on the same stale view. Power of two choices samples two servers at random and picks the less loaded, giving near-optimal balance (maximum load O(log log n) versus O(log n / log log n) for random) with minimal coordination.

</details>

<details>
<summary>How do health checks work, and what can go wrong?</summary>

Active probes (TCP, HTTP, deep) and passive outlier detection mark servers up or down using failure and success thresholds. Problems include flapping from tight thresholds, false positives from deep checks that depend on shared services (causing a full outage when the dependency is slow), and sending traffic to cold instances, solved by readiness checks, slow start and connection draining.

</details>

<details>
<summary>Why are sticky sessions discouraged, and when are they acceptable?</summary>

They create uneven load, lose sessions if the pinned server fails, and complicate autoscaling and deploys. Prefer stateless servers with shared session storage. They are acceptable for inherently connection-bound protocols such as WebSockets or when a per-user in-memory cache gives a large benefit and loss is tolerable.

</details>

<details>
<summary>How would you route users to the nearest healthy region?</summary>

Use a global load balancer: latency- or geo-based DNS with health checks, or anycast addresses announced from many regions. DNS is easy but limited by TTL caching; anycast fails over at routing speed. Also ensure the nearest region has the data (replication) and that remaining regions have capacity for failover.

</details>

<details>
<summary>Why is `hash(key) mod N` a poor choice for choosing a backend, and what replaces it?</summary>

When N changes, almost every key maps to a different server, so a cache fleet loses most hits. Consistent hashing or rendezvous hashing remaps only about 1/N of keys when a node is added or removed.

</details>

## Related

- [[scalability-basics]] for why LBs plus stateless servers enable scale-out
- [[consistent-hashing]] for affinity-preserving distribution
- [[cdn-and-edge]] for edge-level traffic steering
- [[api-gateway-service-discovery]] for client-side balancing and service registries
- [[backend/web-servers-reverse-proxies]] for reverse proxy basics
- [[devops/nginx-load-balancing]] for NGINX configuration
- [[networking/proxies-load-balancers]] for the networking-level view
