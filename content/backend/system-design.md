---
title: "System design fundamentals"
summary: "The building blocks for systems that grow: latency vs throughput, vertical and horizontal scaling, load balancing, replication, sharding with consistent hashing, CAP and PACELC, consistency models, and back-of-the-envelope estimation."
parent: null
order: 90
level: advanced
tags: [architecture]
updated: 2026-12-09
sources:
  - https://www.postgresql.org/docs/current/high-availability.html
  - https://www.postgresql.org/docs/current/warm-standby.html#SYNCHRONOUS-REPLICATION
  - https://nginx.org/en/docs/http/load_balancing.html
  - https://docs.aws.amazon.com/elasticloadbalancing/latest/userguide/how-elastic-load-balancing-works.html
  - https://www.allthingsdistributed.com/2008/12/eventually_consistent.html
  - https://jepsen.io/consistency
  - https://sre.google/sre-book/service-level-objectives/
---

## TL;DR

System design is choosing how data and work are spread across machines so a service stays fast, available and correct as load grows. The core moves are: scale **out** with stateless app servers behind a **load balancer**, add **caches**, **replicate** data for read scale and failover, **shard** (partition) data when one database is not enough, and move slow work to **queues**. Every distributed choice trades off **consistency**, **availability** and **latency** (CAP and PACELC), so start from requirements and rough numbers, not from a favourite technology.

## Explained simply

### The problem, before any jargon

Most apps start as one program on one computer talking to one database. That is fine for a while. Then more people show up, and three things start to go wrong. Pages get slow because the computer is busy. The whole site goes down whenever that one computer restarts or crashes. And eventually the database simply cannot hold or serve all the data.

**System design** is the craft of deciding how to spread the work and the data across several machines so the service stays fast, keeps working when parts fail, and gives correct answers. The catch is that every fix brings a new problem: copies of data can disagree, machines can lose contact with each other, and extra parts cost money and add new ways to fail. So the real skill is not knowing a list of technologies. It is starting from what the system must do and rough numbers, and adding only what those numbers demand.

### The picture to keep in your head

Imagine a bakery that becomes popular.

- At first the baker buys a **bigger oven**. That is **vertical scaling** (scale up): a more powerful machine. Easy, but there is a biggest oven, it is expensive, and if it breaks, everything stops.
- Next the baker **hires more bakers**, each with an ordinary oven. That is **horizontal scaling** (scale out): more machines sharing the work.
- A **host at the door** sends each customer to the shortest queue and stops sending people to a baker who has gone home sick. That is the **load balancer**; checking who is still working is a **health check**.
- For any baker to serve any customer, no baker can keep a customer's order only in their own head. Orders go on a shared board. Servers that keep nothing important locally are **stateless**, and the shared board is a shared store such as Redis or a database.
- The recipe book is precious, so they keep **photocopies** at each station. That is **replication**: several copies of the same data. The head baker's book (the **leader**) is where changes are made; the copies (**followers** or **read replicas**) are updated shortly after. For a moment a station might bake from an old recipe. That delay is **replication lag**, and "the copies catch up eventually" is **eventual consistency**.
- When the bakery opens branches in many cities, one recipe book cannot hold every local special, so each branch keeps only its region's recipes. That is **sharding** (partitioning): splitting the data so each database holds part of it. The rule for which branch keeps which recipe is the **shard key**.
- If the phone line between branches goes down (a **network partition**), each branch must choose: keep selling with possibly outdated recipes (**availability**), or stop selling until the line is back so nobody gets an old recipe (**consistency**). The **CAP theorem** says that during a partition you cannot have both.

### Step by step: sizing a URL shortener

A URL shortener turns a long link into a short code and redirects people who click it. Before drawing any boxes, estimate.

1. **Requirements.** Users create short links and get redirected. Redirects must be fast and almost always work.
2. **Writes.** Assume 1,000,000 new links per day. A day has 86,400 seconds, so 1,000,000 ÷ 86,400 ≈ **12 writes per second** on average.
3. **Reads.** People click links far more often than they create them; assume 100 clicks per link. That is 12 × 100 ≈ **1,157 reads per second** on average.
4. **Peaks.** Traffic is uneven; assume the busiest moments are 5 times the average: about **58 writes** and **5,787 reads per second**.
5. **Storage.** About 500 bytes per link, kept 5 years: 1,000,000 × 365 × 5 × 500 bytes ≈ **912 GB**. Under a terabyte.
6. **Conclusion.** Writes are tiny. Reads are a few thousand a second, which a **cache** (a fast in-memory copy of popular answers) in front of one database, plus a couple of read replicas, handles easily. Under a terabyte fits on one good database. **No sharding needed.** The estimate stopped you from building something complicated for no reason.

| Quantity | Average | Peak (×5) |
| --- | --- | --- |
| New links | 12 per second | 58 per second |
| Redirects | 1,157 per second | 5,787 per second |
| Storage after 5 years | 912 GB | |

Now design for failure. Run at least two stateless app servers behind a load balancer so one can die unnoticed. Keep a replica ready to take over if the main database dies (**failover**). Only after that, look at the numbers again.

### Why copies of data cause trouble

Copying data buys speed and safety, but copies can disagree. With **asynchronous** replication the leader says "saved" before the copies have it: fast, but a user who posts a comment and immediately reloads might hit a replica that has not seen it yet, and a leader crash can lose the last few writes. With **synchronous** replication the leader waits for a copy to confirm: safer, slower, and stuck if that copy is down. A common fix for the comment problem is **read-your-writes**: for a few seconds after you write, your reads go to the leader.

Even with no failures, waiting for copies to agree costs time. **PACELC** captures this: during a **P**artition choose **A**vailability or **C**onsistency; **E**lse choose **L**atency or **C**onsistency. You make this choice per feature: a bank balance or a unique username needs everyone to see the latest value; a like counter can be a little behind.

### The vocabulary of "fast" and "up"

- **Latency** is how long one request takes. It is reported as percentiles: **p99** is the time 99% of requests beat. The slow 1% is what your unhappiest users feel.
- **Throughput** is how many requests per second the system handles, often written **QPS**.
- **Availability** is the share of time the system works: 99.9% ("three nines") still allows about 8.8 hours of downtime a year.
- An **SLO** is the internal target, such as "99.9% of requests under 300 ms".

### How you will use this

- Start every design by writing down requirements and doing the arithmetic: requests per second (divide daily volume by roughly 100,000), peak factor, storage.
- Make app servers stateless and put them behind a load balancer before anything else.
- Add a cache and read replicas when reads dominate; shard only when one database truly cannot cope.
- For each box in your diagram, ask "what happens when this dies?"
- For each piece of data, ask "must everyone see the latest value instantly, or is a few seconds late fine?"

## Core idea

### Requirements and the numbers that matter

Design starts with two kinds of requirements:

- **Functional**: what the system does ("users can shorten a URL and be redirected").
- **Non-functional**: how well it must do it: latency, throughput, availability, durability, consistency, cost.

Key terms:

- **Latency**: time for one request, usually reported as percentiles. **p50** is the median; **p99** means 99% of requests are faster than this. Tail latency (p99, p99.9) is what your unhappiest users feel.
- **Throughput**: requests (or bytes) handled per second, often **QPS** (queries per second) or **RPS**.
- **Availability**: fraction of time the system works. "Three nines" (99.9%) allows about 8.8 hours of downtime per year; "four nines" (99.99%) about 53 minutes.
- **Durability**: the probability that stored data is not lost.
- **SLO (service level objective)**: an internal target, such as "99.9% of requests succeed in under 300 ms over 30 days". An **SLA** is a contractual promise with penalties.

**Back-of-the-envelope estimation** turns requirements into rough numbers. A day has about 86,400 seconds, roughly 10^5. So 10 million requests per day is about 100 per second on average; peaks are often 2 to 10 times the average. Rough latency orders of magnitude worth remembering: memory access ~100 ns, SSD random read ~100 µs, round trip within a data centre ~0.5 ms, cross-continent round trip ~100 ms or more.

### Vertical vs horizontal scaling

| | Vertical scaling (scale up) | Horizontal scaling (scale out) |
| --- | --- | --- |
| What | Bigger machine: more CPU, RAM, faster disk | More machines sharing the load |
| Pros | No code changes, no distribution problems | Near-unlimited growth, redundancy |
| Cons | Hard ceiling, expensive at the top, single point of failure | Needs load balancing, stateless design, data distribution |
| Typical use | Databases first, early-stage apps | Web and app tiers, caches, large data stores |

To scale out the application tier, make servers **stateless**: no user session or uploaded file lives only in one server's memory or disk. Put sessions in Redis or a database, files in object storage. Then any server can handle any request, and servers can be added or removed freely.

### Load balancing

A **load balancer (LB)** spreads incoming requests across a pool of servers and stops sending traffic to unhealthy ones using **health checks** (periodic requests such as `GET /healthz`).

- **Layer 4 (L4)** balancers route by IP and port (TCP/UDP) without reading the request. Very fast.
- **Layer 7 (L7)** balancers understand HTTP, so they can route by path or header, terminate TLS, and add headers. Examples: NGINX, HAProxy, Envoy, AWS Application Load Balancer.

Common algorithms:

| Algorithm | How it picks | Good for |
| --- | --- | --- |
| Round robin | Next server in turn | Equal servers, similar requests |
| Weighted round robin | In turn, proportional to weights | Servers of different sizes |
| Least connections | Server with fewest active connections | Requests of varying duration |
| IP hash / consistent hash | Hash of client or key | Stickiness, cache locality |

**Sticky sessions** (always sending a user to the same server) work around stateful servers but hurt balancing and failover; prefer stateless servers.

```mermaid
flowchart TB
  U[Users] --> DNS[DNS]
  DNS --> CDN["CDN: static and cached"]
  CDN --> LB[Load balancer]
  LB --> A1[App server 1]
  LB --> A2[App server 2]
  LB --> A3[App server 3]
  A1 & A2 & A3 --> R[(Redis cache)]
  A1 & A2 & A3 --> P[(Primary DB)]
  P -->|replication| RR1[(Read replica)]
  P -->|replication| RR2[(Read replica)]
  A1 & A2 & A3 -.->|reads| RR1
  A1 & A2 & A3 --> Q[Queue]
  Q --> W[Workers]
```

### Replication

**Replication** keeps copies of the same data on several machines, for read scaling, failover and durability.

- **Leader-follower (primary-replica)**: all writes go to one **leader**; it streams changes to **followers** (read replicas). Most common setup for PostgreSQL and MySQL.
- **Multi-leader**: several nodes accept writes (for example one per region); conflicting writes must be resolved.
- **Leaderless**: clients write to and read from several nodes; correctness comes from **quorums** (with N copies, write to W and read from R nodes, with W + R > N so reads overlap the latest write). Used by Cassandra and DynamoDB-style systems.

Replication can be **synchronous** (the leader waits for a follower to confirm before acknowledging the write: safer, slower, blocked if the follower is down) or **asynchronous** (acknowledge immediately: faster, but a leader crash can lose the last writes, and followers lag behind). **Replication lag** means a user might write a comment and then not see it when the next read goes to a lagging replica. A fix is **read-your-writes**: route a user's reads to the leader for a few seconds after they write, or track the replication position.

**Failover** promotes a follower to leader when the leader dies. Done wrong, it causes **split brain**: two nodes both believe they are leader and accept conflicting writes. Managed databases and tools like Patroni handle this with consensus and fencing.

### Sharding (partitioning)

When data or write load outgrows one machine, **shard** it: split rows across several databases, each holding a subset. The **shard key** decides where each row lives.

| Strategy | How | Pros | Cons |
| --- | --- | --- | --- |
| Range | `user_id` 1 to 1M on shard A, next 1M on B | Efficient range scans | **Hot spots** (all new users on the last shard) |
| Hash | `hash(user_id) mod N` | Even spread | Range queries hit all shards; changing N moves most keys |
| Consistent hashing | Keys and nodes placed on a hash ring; key goes to next node clockwise | Adding a node moves only about 1/N of keys | More complex; uses **virtual nodes** to balance |
| Directory | Lookup table maps key to shard | Flexible moves | Lookup service is a dependency |

Choose a shard key that spreads load evenly and keeps data that is queried together on the same shard (for a multi-tenant SaaS, `tenant_id`). Cross-shard joins and transactions are expensive, so sharding should be one of the last steps, after indexes, caching, read replicas and vertical scaling. Distributed SQL databases (CockroachDB, YugabyteDB, Google Spanner, Vitess for MySQL, Citus for PostgreSQL) automate much of this.

### CAP and PACELC

The **CAP theorem** says that when a **network partition** (P) happens (some nodes cannot talk to others), a distributed data store must choose between:

- **Consistency (C)**: every read sees the most recent write (here meaning **linearizability**), or returns an error;
- **Availability (A)**: every request to a working node gets a non-error response, possibly stale.

Partitions are not optional in real networks, so the real choice is CP (refuse some requests during a partition) or AP (answer with possibly stale data). It is a choice made per operation, not a label for a whole product.

**PACELC** extends this: if **P**artition, choose **A** or **C**; **E**lse (normal operation), choose **L**atency or **C**onsistency. Even without failures, waiting for replicas to agree costs latency.

```mermaid
flowchart TD
  S{"Network partition?"} -->|yes| PC{"Availability or consistency?"}
  PC -->|A| AP["Serve possibly stale data"]
  PC -->|C| CP["Reject or wait"]
  S -->|no| EL{"Latency or consistency?"}
  EL -->|L| L["Fast, async replication"]
  EL -->|C| C["Slower, sync or quorum"]
```

### Consistency models

From strongest to weakest (simplified):

- **Linearizable (strong)**: the system behaves as if there were one copy; once a write completes, every later read sees it.
- **Sequential / causal**: everyone sees operations in an order that respects cause and effect (a reply never appears before the comment it answers).
- **Read-your-writes, monotonic reads**: per-user guarantees; you always see your own writes, and you never see time go backwards.
- **Eventual**: if writes stop, all replicas converge eventually; in the meantime reads may be stale.

Pick per feature: a bank balance or unique username needs strong consistency; a like counter or a news feed can be eventual.

### Putting it together: a design checklist

1. Clarify requirements and estimate scale (users, QPS, storage, read/write ratio).
2. Sketch the API and data model.
3. Draw the simple version: clients, LB, stateless app, one database.
4. Find the bottleneck from the numbers; add caching, replicas, queues, CDN, sharding only where needed.
5. Address failure: what happens when each box dies? Redundancy, timeouts, retries, backups.
6. Name the trade-offs explicitly (consistency vs latency, cost vs availability).

## Example

### 1. Back-of-the-envelope estimate for a URL shortener (Python)

```python
# estimate.py
DAY = 86_400
writes_per_day = 1_000_000          # new short URLs per day
read_write_ratio = 100              # redirects are far more common than creations
bytes_per_record = 500              # short code, long URL, metadata, index overhead
years = 5
peak_factor = 5                     # peak traffic vs daily average

write_qps = writes_per_day / DAY
read_qps = write_qps * read_write_ratio
storage_gb = writes_per_day * 365 * years * bytes_per_record / 1e9

print(f"avg write QPS: {write_qps:,.0f}   peak: {write_qps * peak_factor:,.0f}")
print(f"avg read QPS:  {read_qps:,.0f}   peak: {read_qps * peak_factor:,.0f}")
print(f"storage after {years} years: {storage_gb:,.0f} GB")
print(f"distinct codes with 7 base62 chars: {62**7:,}")
```

```bash
python3 estimate.py
```

```text
avg write QPS: 12   peak: 58
avg read QPS:  1,157   peak: 5,787
storage after 5 years: 912 GB
distinct codes with 7 base62 chars: 3,521,614,606,208
```

Reading the numbers: writes are tiny, reads are a few thousand per second at peak (easily handled by a cache in front of a database plus a few replicas), and under a terabyte of data fits on one well-provisioned database. No sharding needed yet: the estimate saved you from over-engineering.

### 2. Why naive `hash mod N` sharding hurts, and consistent hashing helps

```python
# sharding.py
import bisect, hashlib

def h(key: str) -> int:
    return int(hashlib.md5(key.encode()).hexdigest(), 16)   # stable hash (not Python's randomized hash())

keys = [f"user:{i}" for i in range(10_000)]

# Naive modulo sharding: going from 4 to 5 shards
moved = sum(h(k) % 4 != h(k) % 5 for k in keys)
print(f"mod N: {moved / len(keys):.0%} of keys move")

class Ring:
    def __init__(self, nodes, vnodes=100):
        # each physical node gets many points ("virtual nodes") on the ring for even spread
        self.points = sorted((h(f"{n}#{v}"), n) for n in nodes for v in range(vnodes))
        self.hashes = [p for p, _ in self.points]
    def node_for(self, key):
        i = bisect.bisect(self.hashes, h(key)) % len(self.points)   # next point clockwise
        return self.points[i][1]

before = Ring(["db0", "db1", "db2", "db3"])
after = Ring(["db0", "db1", "db2", "db3", "db4"])
moved = sum(before.node_for(k) != after.node_for(k) for k in keys)
print(f"consistent hashing: {moved / len(keys):.0%} of keys move")
```

```bash
python3 sharding.py
```

```text
mod N: 80% of keys move
consistent hashing: 19% of keys move
```

With modulo, adding one shard forces most data to migrate. With a hash ring, only about 1/5 of keys move (the share the new node takes over). Redis Cluster uses a related idea with 16,384 fixed **hash slots**, and Cassandra and DynamoDB use rings.

### 3. A load balancer and stateless servers, simulated (Python)

```python
# lb.py
import itertools, random

random.seed(3)

class Server:
    def __init__(self, name): self.name, self.healthy, self.handled = name, True, 0
    def handle(self, req):
        self.handled += 1
        return f"{self.name} served {req}"

class RoundRobinLB:
    def __init__(self, servers): self.servers, self.cycle = servers, itertools.cycle(servers)
    def route(self, req):
        for _ in range(len(self.servers)):          # skip unhealthy servers
            s = next(self.cycle)
            if s.healthy:
                return s.handle(req)
        raise RuntimeError("503: no healthy servers")

SESSIONS = {}                                       # shared store (Redis in real life), not server memory

servers = [Server(f"app{i}") for i in range(3)]
lb = RoundRobinLB(servers)
SESSIONS["sid-1"] = {"user": "ada"}                 # login on any server writes the shared store
for i in range(6):
    if i == 3:
        servers[1].healthy = False                  # health check fails: app1 removed from rotation
        print("-- app1 marked unhealthy")
    print(lb.route(f"req{i} as {SESSIONS['sid-1']['user']}"))
print({s.name: s.handled for s in servers})
```

```bash
python3 lb.py
```

```text
app0 served req0 as ada
app1 served req1 as ada
app2 served req2 as ada
-- app1 marked unhealthy
app0 served req3 as ada
app2 served req4 as ada
app0 served req5 as ada
{'app0': 3, 'app1': 1, 'app2': 2}
```

Because the session lives in a shared store, the user stays logged in no matter which server answers, and losing `app1` is invisible to them.

## Pitfalls

- **Designing for imaginary scale.** Sharding and multi-region setups for 50 requests per second add cost and failure modes. Estimate first; a single well-indexed PostgreSQL with replicas and a cache carries a surprising amount of traffic.
- **Stateful app servers.** Sessions or uploads stored on local memory or disk break when the load balancer sends the next request elsewhere or a server dies. Keep app servers stateless.
- **Ignoring replication lag.** Reading from a replica right after a write can show old data and confuse users. Use read-your-writes routing for the writer, or read from the leader for critical paths.
- **Bad shard keys.** A key like `created_date` or a celebrity user's id concentrates load on one shard (hot spot). Choose high-cardinality keys that spread writes and keep related data together.
- **Averages instead of percentiles.** A 50 ms average can hide a 3-second p99. Set SLOs on p95/p99 and measure them (see [[observability]]).
- **Treating CAP as a product label.** "Our database is CP" hides per-operation settings and the latency trade-off of PACELC. Ask what happens for *this* read or write during a partition and in normal operation.
- **Single points of failure.** One load balancer, one primary without automated failover, one region, one DNS provider. List each component and ask "what if it dies?".
- **Retry storms.** Clients retrying immediately after an outage can keep a recovering system down. Use exponential backoff with jitter, timeouts and circuit breakers.

> **Note:** Start every design from requirements and rough numbers. The numbers tell you where the real bottleneck is; adding components without them only adds ways to fail.

## Revision questions

<details>
<summary>Why do app servers need to be stateless to scale horizontally?</summary>

A load balancer can send each request to any server and servers can be added, removed or crash at any time. If session data or files live in one server's memory or disk, requests routed elsewhere lose them. Keeping state in shared stores (Redis, database, object storage) makes every server interchangeable.

</details>

<details>
<summary>Explain CAP in one sentence, and what PACELC adds.</summary>

During a network partition a distributed store must choose between consistency (reject or wait) and availability (answer with possibly stale data). PACELC adds that even with no partition there is a trade-off between latency and consistency, because waiting for replicas to agree takes time.

</details>

<details>
<summary>What is the difference between synchronous and asynchronous replication, and what can go wrong with each?</summary>

Synchronous: the leader waits for a replica to confirm before acknowledging, so no acknowledged write is lost, but writes are slower and stall if the replica is unavailable. Asynchronous: the leader acknowledges immediately, which is fast, but replicas lag (stale reads) and a leader crash can lose the most recent writes.

</details>

<details>
<summary>What would happen if you sharded users by `hash(user_id) % N` and then increased N from 8 to 9?</summary>

Most keys would map to a different shard (roughly 8 in 9), so you would need to migrate almost all data, causing heavy load and a complex cut-over. Consistent hashing or a fixed number of logical slots mapped to physical nodes avoids this by moving only a small fraction of keys.

</details>

<details>
<summary>When is a leaderless quorum read guaranteed to see the latest write?</summary>

When the read and write sets must overlap: with N replicas, writes acknowledged by W and reads querying R nodes, W + R > N. For example N = 3, W = 2, R = 2. Even then, edge cases such as concurrent writes and failed partial writes mean it is not full linearizability without extra mechanisms.

</details>

<details>
<summary>Practical task: estimate average and peak QPS for 50 million page views per day with a peak factor of 4.</summary>

50,000,000 / 86,400 is about 579 requests per second on average; peak is about 4 x 579, roughly 2,300 requests per second. Rounding with 10^5 seconds per day gives about 500 and 2,000, which is close enough for a design discussion.

</details>

## Related

- [[caching]]
- [[message-queues]]
- [[architecture-styles]]
- [[nosql]]
- [[transactions-isolation]]
- [[how-the-web-works]]
