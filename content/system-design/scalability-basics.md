---
title: "Scalability: vertical, horizontal and stateless services"
summary: "What scaling means and how to do it: scale up vs scale out, why stateless application tiers matter, where session state goes, removing single points of failure, and availability nines with SLI, SLO and SLA."
parent: null
order: 30
level: beginner
tags: [system-design, scalability, availability]
updated: 2026-12-09
sources:
  - https://sre.google/sre-book/service-level-objectives/
  - https://12factor.net/processes
  - https://aws.amazon.com/architecture/well-architected/
  - https://docs.aws.amazon.com/wellarchitected/latest/reliability-pillar/availability.html
  - https://martinkleppmann.com/2017/03/27/designing-data-intensive-applications.html
---

## TL;DR

A system is **scalable** if adding resources lets it handle more load without redesign. You can **scale vertically** (a bigger machine) or **horizontally** (more machines). Horizontal scaling needs **stateless** services: any server can handle any request because state lives in shared stores. Reliability adds a second axis: remove **single points of failure** with redundancy and quantify the goal with availability targets (SLOs). For the broader fundamentals see [[backend/system-design]].

## Explained simply

### The problem, before any jargon

Your app works fine for 100 users. Then 100,000 show up and the server is at 100 percent CPU. Two separate things can go wrong, and people mix them up.

- **Not enough capacity**: the load grew and one machine cannot keep up. This is a **scalability** problem.
- **Too fragile**: when that one machine dies, everything is down. This is an **availability** problem.

**Scalability** means that adding resources lets the system handle more load without redesigning it. Two numbers describe load: **throughput** (work finished per second, such as requests per second) and **latency** (how long one request takes). Latency is quoted in percentiles. **p50** is the median. **p99** means 99 percent of requests were faster than this, so the slowest 1 percent start here. Tail latency matters because a page that makes 50 backend calls will hit a slow p99 call on most page views.

### The picture to keep in your head

Think of a restaurant that is getting busier.

- **Scale up (vertical scaling)**: hire a faster, stronger chef and buy a bigger stove. No change to how the kitchen runs. But there is a limit to how good one chef can be, the price rises steeply at the top, and if that chef is sick, you are closed.
- **Scale out (horizontal scaling)**: open more identical kitchens with a host at the door who sends each order to one of them (a **load balancer**, see [[load-balancing]]). Practically no ceiling, and one kitchen closing only reduces capacity. But now the kitchens must coordinate, and a customer's order cannot depend on remembering which kitchen took it.

That last point is the heart of this topic. **State** is anything a server remembers between requests: a logged-in session, a shopping cart, an upload in progress. A server is **stateless** when it remembers none of it locally. Everything it needs comes with the request or from a shared store (like Redis or a database). Then any kitchen can serve any customer.

Where the analogy breaks: scaling up is underrated. A single modern machine with hundreds of GB of RAM handles a huge number of workloads, and it avoids all distributed-systems problems. "Scale up first, scale out when forced" is sound advice, especially for databases.

### Step by step: why state breaks scale-out

You run two app servers, A and B, behind a load balancer. The app stores the logged-in user's session in each server's own memory.

1. Priya logs in. The balancer sends her to A. A stores "Priya is logged in" in its memory.
2. Priya clicks her cart. The balancer sends this request to B.
3. B has never heard of Priya, so it shows a login page. She is confused.

Three fixes:

- **Sticky sessions**: the balancer always sends Priya to A (using a cookie). Works, but load becomes uneven, and if A dies, her session is gone.
- **Shared session store**: A and B both keep sessions in Redis. Priya's cookie holds only a session ID. Either server looks it up. Servers are now stateless, so you can add, remove or restart any of them at any time.
- **Client-side token**: a signed token (such as a JWT) carries the claims, so no lookup is needed. Easy to scale but hard to revoke before it expires.

The same logic applies to local disk files (use object storage instead), in-memory caches that must agree (use a shared cache), and jobs that would run on every instance (use a job queue or a leader).

### Where the hard part is

A typical system has tiers that scale differently:

1. **App tier**: stateless, so just add copies. Easy.
2. **Cache tier**: partition keys across nodes ([[consistent-hashing]]).
3. **Database tier**: the hard one. Escalate in order: indexes and query tuning, a bigger machine, read replicas ([[replication]]), caching, then **sharding** (splitting data across machines, see [[sharding-partitioning]]).
4. **Slow work** (email, thumbnails): put it on a queue and process it with workers.
5. **Static files**: push to a CDN ([[cdn-and-edge]]).

### Step by step: availability, with real arithmetic

Availability is the fraction of time the system works, quoted in "nines". 99.9 percent allows about 8.77 hours of downtime a year, 99.99 percent about 52.6 minutes, 99.999 percent about 5.26 minutes.

A **single point of failure** (SPOF) is any one component whose failure takes everything down. Components in **series** (all required) multiply their availabilities. Take a load balancer at 99.99 percent, an app tier at 99.95 percent and a database at 99.95 percent:

1. 0.9999 x 0.9995 = 0.99940005.
2. 0.99940005 x 0.9995 is about 0.9989.
3. The whole path is about 99.89 percent, lower than any single part. Every extra dependency lowers availability.

Components in **parallel** (any one is enough) multiply their failure probabilities. Two independent replicas, each 99 percent available, each fail 1 percent of the time. Both fail together 0.01 x 0.01 = 0.0001, so the pair is 99.99 percent. This assumes failures are independent (not the same rack, same bad deploy) and failover is instant and perfect, which is optimistic. Redundancy that has never been tested is a hope, not a feature.

### Three words about promises

- **SLI** (service level indicator): a measurement, such as "fraction of requests answered in under 300 ms without a server error."
- **SLO** (service level objective): your internal target for it, such as 99.9 percent over 30 days. The gap to 100 percent is your **error budget**, the unreliability you may spend on releases.
- **SLA** (service level agreement): a contract with customers, usually looser than the SLO, with refunds if broken.

Each extra nine costs roughly ten times more effort. Pick the target from business need: a reporting dashboard does not need five nines.

### How you will use this

- Add an app server and logins break? You have local state. Move it out.
- One machine at 100 percent CPU: first tune and cache, then scale up, then scale out.
- Draw your request path and circle every single copy of anything: each circle is a SPOF.
- When someone asks for "five nines", ask what an hour of downtime really costs.

## Core idea

### What "scale" means

Load has parameters: requests per second, data volume, concurrent connections, number of users. **Scalability** is how performance and cost change as load grows. A system that doubles throughput when you double servers scales roughly **linearly**; most real systems fall short because of shared bottlenecks (a single database, a lock, a coordinator). Two related terms:

- **Throughput**: work completed per unit time (requests per second).
- **Latency**: time for one request. Measured as percentiles: **p50** (median), **p99** (the slowest 1% start here). Tail latency matters because a page that makes 50 backend calls hits a p99 event on almost every page view.

### Vertical scaling (scale up)

Give one machine more CPU, RAM, faster disks.

- Pros: no code change, no distributed-systems problems, strong consistency is free, simplest operations.
- Cons: hardware ceiling, cost grows faster than capacity at the high end, the machine is a **single point of failure** (SPOF), resizing often needs downtime.

Vertical scaling is underrated. A single modern server with hundreds of GB of RAM and fast NVMe storage handles a huge number of workloads. "Scale up first, scale out when forced" is sound advice, especially for databases.

### Horizontal scaling (scale out)

Run more machines behind a **load balancer** (see [[load-balancing]]).

- Pros: near-unlimited ceiling, commodity hardware, failure of one node is tolerable, can scale elastically (autoscaling).
- Cons: distributed-systems complexity (network failures, partial failures, consistency), more operational overhead, code must tolerate running in many copies.

| Aspect | Vertical | Horizontal |
| --- | --- | --- |
| Ceiling | Largest available machine | Practically very high |
| Complexity | Low | High |
| Failure impact | Total outage if it dies | Partial capacity loss |
| Cost curve | Superlinear near the top | Roughly linear |
| Downtime to resize | Often yes | No (add nodes) |
| Data tier | Easy: one node | Hard: needs [[sharding-partitioning]] and [[replication]] |

In practice you do both: scale each tier up to a sensible machine size, then out.

### Stateless services

**State** is data a server remembers between requests (a logged-in user's session, a shopping cart, an upload in progress). A server is **stateless** when it keeps no such data in its own memory or disk between requests; everything it needs arrives with the request or comes from a shared store.

Why this matters: if request 1 hits server A and request 2 hits server B, a stateless design works identically. Then:

- Any server can be added, removed or restarted at any time (autoscaling, rolling deploys).
- A crashed server loses nothing.
- The load balancer can use simple algorithms.

```mermaid
flowchart LR
  C["Clients"] --> LB["Load balancer"]
  LB --> A1["App server 1<br/>stateless"]
  LB --> A2["App server 2<br/>stateless"]
  LB --> A3["App server N<br/>stateless"]
  A1 --> S[("Shared session store<br/>Redis")]
  A2 --> S
  A3 --> S
  A1 --> DB[("Database")]
  A2 --> DB
  A3 --> DB
```

#### Where does session state go?

| Approach | How | Pros | Cons |
| --- | --- | --- | --- |
| **Sticky sessions** | Load balancer pins a user to one server (cookie) | No code change | Uneven load, lost session on server death, hampers autoscaling |
| **Server-side shared store** | Session id in a cookie; data in Redis or a database | Easy to revoke, small cookie | Extra network hop, store must be highly available |
| **Client-side token** | Signed token (for example JWT) carries claims | No lookup, scales trivially | Hard to revoke before expiry, size limits, must protect signing keys |

See [[backend/auth]] for sessions versus tokens in detail. The pattern for scale: keep app servers stateless, push state to a dedicated tier that is built for it.

Other kinds of local state to eliminate: files written to local disk (use object storage), in-memory caches that must agree across servers (use a shared cache), scheduled jobs that run on every instance (use a leader or a job queue), and in-process counters for rate limiting (use a shared store; see [[backend/rate-limiting]]).

### Scaling each tier

A typical web system has tiers that scale differently:

1. **Web / app tier**: stateless, scale out behind a load balancer. Easy.
2. **Cache tier**: scale out with partitioning ([[consistent-hashing]]).
3. **Database tier**: the hard one. Order of escalation: indexes and query tuning, bigger machine, read replicas, caching, then sharding. See [[backend/database-scaling]].
4. **Async work**: move slow tasks (email, thumbnails, fan-out) to a queue and workers ([[backend/message-queues]]), which both smooths spikes and decouples scaling.
5. **Static content**: push to a CDN ([[cdn-and-edge]]).

### Single points of failure and redundancy

A **single point of failure** is any component whose failure takes down the whole system. Hunt for them at every layer: one load balancer, one database primary, one availability zone, one DNS provider, one config service, one person who knows the deploy process.

Fixes follow a pattern: **redundancy** plus **failover**.

- **Active-active**: multiple instances all serve traffic (stateless app servers). A failure reduces capacity but nothing else.
- **Active-passive** (hot standby): one instance serves, another is ready and takes over on failure. Common for databases and load balancers (virtual IP or managed failover). Failover takes seconds to minutes and risks losing recently committed data if replication is asynchronous.
- **Multi-AZ and multi-region**: spread across **availability zones** (isolated data centres in a region) to survive facility failures, across regions to survive regional outages at much higher cost and complexity.

Redundancy only helps if failures are **independent**. Two replicas on the same rack, with the same bad deploy, or behind the same misconfigured firewall fail together. Also, redundancy must be tested: an untested failover is a hope, not a feature.

### Availability, nines, SLI, SLO, SLA

**Availability** is the fraction of time (or of requests) a system works correctly. It is quoted in "nines".

| Availability | Downtime per year | Per month (30 d) | Per day |
| --- | --- | --- | --- |
| 99% | 3.65 days | 7.2 hours | 14.4 minutes |
| 99.9% ("three nines") | 8.77 hours | 43.2 minutes | 1.44 minutes |
| 99.99% ("four nines") | 52.6 minutes | 4.32 minutes | 8.6 seconds |
| 99.999% ("five nines") | 5.26 minutes | 26 seconds | 0.86 seconds |

Three vocabulary terms (from Google's SRE book):

- **SLI** (service level indicator): a measured quantity, such as "fraction of HTTP requests that return a non-5xx response in under 300 ms".
- **SLO** (service level objective): an internal target for an SLI, such as "99.9% of requests over 30 days". The gap between 100% and the SLO is the **error budget**: the allowed unreliability you can spend on releases and experiments.
- **SLA** (service level agreement): a contractual promise to customers, usually looser than the SLO, with penalties (credits) if breached.

#### Combining availabilities

Components in **series** (every one is required) multiply: a request path through a load balancer (99.99%), an app tier (99.95%) and a database (99.95%) gives about 0.9999 x 0.9995 x 0.9995 = 99.89%. Adding dependencies always lowers availability.

Components in **parallel** (any one suffices) improve it: two independent replicas each at 99% give 1 - (0.01 x 0.01) = 99.99%. This assumes independence and instant, perfect failover, which is optimistic.

```mermaid
flowchart LR
  subgraph series["Series: availability multiplies"]
    A["LB 99.99%"] --> B["App 99.95%"] --> C["DB 99.95%"]
  end
  subgraph parallel["Parallel: failure probability multiplies"]
    D["Replica 99%"]
    E["Replica 99%"]
  end
```

Each extra nine costs roughly an order of magnitude more effort and money. Choose the target from business need, not from pride. A reporting dashboard does not need five nines.

### Other scalability levers

- **Caching**: reduces load on the slowest tier ([[backend/caching]]).
- **Asynchronous processing**: accept work fast, finish later.
- **Replication and partitioning**: spread data and reads.
- **Denormalisation** and precomputation: trade write cost and storage for cheap reads.
- **Backpressure and load shedding**: reject or queue excess work to protect the system (see [[backend/resilience-patterns]]).
- **Autoscaling**: add or remove stateless instances from metrics like CPU or queue depth, with cooldowns to avoid flapping.

### Types of scaling: the scale cube and elasticity

Beyond "up versus out", there are several distinct ways to scale. The **AKF scale cube** names three axes you can combine:

| Axis | Name | What it does | Example | Cost |
| --- | --- | --- | --- | --- |
| X | **Horizontal duplication** | Run identical clones behind a load balancer | 20 copies of the same stateless API | Cheap, but does not help with data size |
| Y | **Functional decomposition** | Split by function or service | Separate auth, search and checkout services | Operational and team complexity |
| Z | **Data partitioning** | Each instance owns a slice of the data | Users A to M on shard 1, N to Z on shard 2 ([[sharding-partitioning]]) | Cross-shard queries, resharding |

There is also **diagonal scaling**: scale up a node until it is no longer cost-effective, then scale out. Databases often follow it (big primary, then replicas, then shards).

Scaling can also be classified by what grows: **load scalability** (more requests), **data scalability** (more stored bytes), **geographic scalability** (users in more regions, see [[cdn-and-edge]]) and **organisational scalability** (more teams working without blocking each other).

Autoscaling policies come in several kinds:

| Policy | Trigger | Good for | Weakness |
| --- | --- | --- | --- |
| **Reactive (metric based)** | CPU, queue depth, requests per instance crossing a threshold | Unpredictable traffic | Lags behind spikes by the instance boot time |
| **Scheduled** | Clock (scale up at 08:00, down at 22:00) | Known daily or weekly patterns | Useless for surprises |
| **Predictive** | Forecast from history | Recurring but ramping traffic | Needs history, can mis-forecast |
| **Manual / pre-warmed** | Operator action before a launch | Big events (sales, broadcasts) | Human error, costs while idle |

Redundancy for failover also has temperatures: **hot standby** (running and in sync, takes over in seconds), **warm standby** (running but lagging or scaled down, takes minutes) and **cold standby** (provisioned from backups on demand, takes hours but costs least).

## Example

### Making a stateful app stateless (Python, Flask-style sketch)

Before: sessions stored in process memory, so only one server works.

```python
# BAD for scale-out: each process has its own dict
SESSIONS = {}

def login(user_id):
    token = new_token()
    SESSIONS[token] = {"user_id": user_id}   # lost on restart, invisible to other servers
    return token
```

After: sessions in Redis with a TTL, so any server can serve any request.

```python
import json, os, secrets
import redis

r = redis.Redis.from_url(os.environ["REDIS_URL"])  # shared store, not local memory
TTL_SECONDS = 3600

def login(user_id: int) -> str:
    token = secrets.token_urlsafe(32)
    r.set(f"session:{token}", json.dumps({"user_id": user_id}), ex=TTL_SECONDS)
    return token

def current_user(token: str):
    raw = r.get(f"session:{token}")
    if raw is None:
        return None                           # expired or invalid
    r.expire(f"session:{token}", TTL_SECONDS)   # sliding expiration
    return json.loads(raw)
```

Redis itself must now be highly available (replication plus failover; see [[redis/redis-replication-sentinel]]), otherwise you have moved the single point of failure rather than removed it.

### Availability math, worked

Requirement: 99.95% availability for a checkout flow. Dependencies:

```text
Load balancer (managed, multi-AZ)  99.99%
App tier (6 instances, 3 AZs)      99.99% (parallel redundancy, stateless)
Primary DB with sync standby       99.95%
Payment provider (third party)     99.9%

Series: 0.9999 * 0.9999 * 0.9995 * 0.999 = 0.9983  -> 99.83%
```

The target of 99.95% is not met, and the weakest links are the DB and the payment provider. Options: degrade gracefully when the payment provider is down (queue the order, retry), add a second provider, or lower the promise. The math tells you where to spend effort.

### Autoscaling policy sketch

```yaml
# Illustrative Kubernetes HorizontalPodAutoscaler
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: web
spec:
  scaleTargetRef: { apiVersion: apps/v1, kind: Deployment, name: web }
  minReplicas: 3          # never below 3: survives one AZ loss
  maxReplicas: 30
  metrics:
    - type: Resource
      resource: { name: cpu, target: { type: Utilization, averageUtilization: 60 } }
```

This only works because the pods are stateless: new pods receive traffic immediately and old ones can be killed without losing sessions. See [[devops/kubernetes-basics]].

## Pitfalls

- **Scaling out the wrong tier.** Adding app servers does nothing if the database is the bottleneck, and can make it worse by multiplying connections. Find the bottleneck first (measure).
- **Hidden state.** Local files, in-memory caches, singleton cron jobs and in-process locks silently break horizontal scaling.
- **Sticky sessions as a crutch.** They hide state problems and cause hot servers and lost sessions on failure.
- **Redundancy that is not independent.** Two instances in one AZ, one deploy pipeline pushing a bad build to both, or a shared dependency makes the redundancy illusory.
- **Quoting nines without defining the measurement.** Availability of what, measured how, over which window, excluding maintenance? Without an SLI definition, the number is meaningless.
- **Moving the SPOF.** Putting sessions in a single Redis node removes the app SPOF but creates a new one.
- **Premature horizontal scale.** Distributed systems cost complexity. If one beefy node with a replica meets requirements, stop there.
- **Ignoring tail latency.** Averages hide the p99. A fan-out request waits for its slowest dependency.

> **Note:** Serial dependencies lower availability multiplicatively, so a system is rarely more available than its least reliable hard dependency. To exceed a dependency's availability, make the dependency optional (graceful degradation), cache its data, or add independent redundancy.

## Revision questions

<details>
<summary>What is the difference between vertical and horizontal scaling, and when would you prefer each?</summary>

Vertical scaling adds resources to one machine; horizontal adds machines. Prefer vertical first for simplicity, especially for databases, as long as one node meets capacity and failure goals. Move to horizontal when you hit the hardware ceiling, need fault tolerance, or need elasticity, and the workload can be partitioned or is stateless.

</details>

<details>
<summary>What does it mean for a service to be stateless, and why does scaling need it?</summary>

A stateless server keeps no per-client data between requests; all state comes with the request or lives in shared stores. Then any instance can serve any request, so the load balancer can distribute freely, instances can be added or killed at will, and a crash loses nothing. Stateful servers force sticky routing and complicate failover.

</details>

<details>
<summary>How would you handle user sessions in a horizontally scaled web app?</summary>

Keep servers stateless. Either store the session in a shared, replicated store such as Redis keyed by an opaque cookie, or use signed client-side tokens. Shared store gives easy revocation at the cost of a lookup; tokens avoid lookups but are harder to revoke. Sticky sessions are a fallback, not a design.

</details>

<details>
<summary>Compute the availability of three components in series, each 99.9%, and two in parallel, each 99.9%.</summary>

Series: 0.999^3 = 0.997, so 99.7%, about 26 hours of downtime per year. Parallel: 1 - (0.001)^2 = 0.999999, so 99.9999%, assuming independent failures and perfect failover, which real systems only approach.

</details>

<details>
<summary>Explain SLI, SLO, SLA and error budget.</summary>

An SLI is a measured indicator of service quality (such as the fraction of requests succeeding under 300 ms). An SLO is the internal target for it (99.9% over 30 days). An SLA is a customer-facing contract with consequences, usually looser than the SLO. The error budget is 100% minus the SLO, the amount of unreliability the team may spend on risky changes.

</details>

<details>
<summary>What is a single point of failure and how do you find and remove them?</summary>

It is any component whose failure causes a system outage. Find them by walking the request path and asking "what if this dies?" at each layer, including DNS, load balancers, databases, AZs and processes. Remove them with independent redundancy, health checks and tested automatic failover, and verify with failure drills.

</details>

## Related

- [[backend/system-design]] for the high-level fundamentals
- [[load-balancing]] for distributing traffic across stateless servers
- [[cdn-and-edge]] for scaling static and media delivery
- [[replication]] and [[sharding-partitioning]] for scaling the data tier
- [[back-of-envelope-estimation]] for deciding how much scale you need
- [[backend/resilience-patterns]] for surviving partial failures
- [[devops/sre-incidents]] for running to an SLO in practice
