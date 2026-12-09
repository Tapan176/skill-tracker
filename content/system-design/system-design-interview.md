---
title: "The system design interview framework"
summary: "A repeatable 4-step method for open-ended design interviews: pin down requirements, estimate scale, sketch a high-level design, then deep dive. Covers time boxing, what interviewers grade and common failure modes."
parent: null
order: 10
level: beginner
tags: [system-design, interview, architecture]
updated: 2026-12-09
sources:
  - https://github.com/donnemartin/system-design-primer
  - https://sre.google/sre-book/table-of-contents/
  - https://aws.amazon.com/architecture/well-architected/
  - https://martinfowler.com/articles/microservices.html
---

## TL;DR

A **system design interview** gives you a vague prompt ("design Twitter", "design a URL shortener") and 35 to 45 minutes. The interviewer is not looking for one correct answer; they grade how you clarify, estimate, structure, make trade-offs and communicate. Use a fixed 4-step loop: **requirements, estimates, high-level design, deep dives**, and keep talking through your reasoning the whole time. For the underlying building blocks see [[backend/system-design]].

## Explained simply

### The problem, before any jargon

In a coding interview you get a clear task ("reverse this list") and there is a right answer. In a system design interview you get one vague sentence, such as "design a URL shortener" or "design Twitter", and about 35 to 45 minutes. Nobody has told you how many users there are, what must be fast, or what may be slightly wrong. If you start drawing servers straight away, you are guessing, and the interviewer can see it.

The interview exists because real engineering work starts the same way: someone gives a fuzzy goal, and an engineer has to turn it into a plan that fits the budget, the time and the team. So the interviewer is not checking whether your final drawing matches theirs. They are watching **how you get there**: whether you ask before building, whether your choices are backed by numbers, and whether you can explain what each choice costs.

### The picture to keep in your head

Think of an architect asked by a friend to "build a bridge".

- A bad architect starts pouring concrete. A good one first asks: over what river, how many cars a day, trucks too, what budget? These questions are the **requirements**. Things the bridge must *do* ("carry cars from one bank to the other") are **functional requirements**. Things about *how well* it does them ("survive a flood", "open 99.99% of the year", "no queue longer than 2 minutes") are **non-functional requirements**: speed (**latency**), uptime (**availability**), correctness under concurrent use (**consistency**), and scale.
- Next they work out the load: how many tonnes per hour must cross. This is the **estimate** step, a rough calculation done on the back of an envelope, just precise enough to decide between a footbridge and a motorway bridge.
- Then they sketch the overall shape: two towers, cables, a deck. This is the **high-level design**: the boxes (servers, databases, caches, queues) and the arrows between them.
- Finally they spend real time on the hardest part, such as foundations in soft riverbed. This is the **deep dive**: one or two components examined in detail, with alternatives and what happens when something fails.
- Throughout, they say why: "a suspension bridge costs more, but it needs no pillar in the water". Every choice has a **trade-off**, something you give up to get something else.

Where the analogy breaks: a real bridge is built once, but in the interview the client changes their mind on purpose ("now it must work in Asia too"). When that happens you go back to the requirements and the estimates, not just add another box.

### Step by step: the first 10 minutes of "design a URL shortener"

1. **Ask questions (minutes 0 to 5).** "Do users need accounts? Analytics? Custom aliases? How many new links per month?" Suppose the interviewer says: about 100 million new links a month, many more reads than writes, analytics can wait.
2. **Write down the functional requirements.** Create a short link from a long one. Visiting the short link redirects to the long one. Out of scope for now: analytics dashboard, user accounts. Saying what you will *not* do is part of the grade.
3. **Write down the non-functional requirements.** Redirects must be fast (p99 under 50 ms, meaning 99 out of 100 redirects finish within 50 ms). Redirects should be up 99.99% of the time. Codes must not collide. Reads to writes are about 100 to 1.
4. **Estimate (minutes 5 to 10).** Do the arithmetic out loud:

| Quantity | Calculation | Result |
| --- | --- | --- |
| Writes per second | 100,000,000 / (30 x 86,400 s) | about 40/s |
| Reads per second (average) | 40 x 100 | about 4,000/s |
| Reads per second (peak, 3x) | 4,000 x 3 | about 12,000/s |
| Links after 5 years | 100M x 12 x 5 | 6 billion |
| Storage at about 500 bytes each | 6B x 500 B | about 3 TB |
| Codes with 7 letters and digits (62 symbols) | 62^7 | about 3.5 trillion, far more than 6 billion |

5. **Turn numbers into decisions.** 12,000 tiny lookups per second is a job for a cache in front of a database. 3 TB over five years fits on a few machines. 7 characters is plenty. You have not drawn anything yet, but most of the design is already justified.
6. **Then sketch (minutes 10 to 25).** List the two API calls (`POST /urls`, `GET /{code}`), the one main table (code to long URL), and a box diagram. Trace one write and one read end to end.
7. **Then go deep (minutes 25 to 40).** For this problem the hard part is generating unique, unguessable codes and keeping the cache hit rate high. Pick one and discuss two options and their costs.
8. **Wrap up (minutes 40 to 45).** Name the bottleneck, how you would monitor it, and what you would build next.

### Why numbers come before boxes

Estimates are not a ritual. They tell you how much machinery is justified. About 50 requests per second fits on one server and one database, so adding a message queue there is over-engineering. About 100,000 reads per second needs a **cache** (a fast in-memory copy of hot data) and **read replicas** (extra copies of the database that serve reads). About 10 TB of new data a year pushes you toward **sharding** (splitting data across machines). Round aggressively and say your assumptions; the interviewer cares about the order of magnitude, not the third digit.

### What the interviewer writes down

Interviewers usually score you on a handful of dimensions, even if the names vary by company:

- **Exploring the problem**: did you ask, scope and prioritise before designing?
- **Breadth**: do you know the standard parts (load balancer, cache, queue, database, CDN) and when each fits?
- **Depth**: can you explain how one or two parts work inside?
- **Trade-offs**: do your sentences sound like "X, because requirement Y, at cost Z"?
- **Communication**: do you think out loud, check in, and follow hints?

Seniority changes the bar. A junior candidate needs a working design; a senior one also covers failures, operations and how the design grows.

### How you will use this

- Open every practice problem with five minutes of questions and a written list of requirements, including what is out of scope.
- Say the assumptions behind every estimate, and follow each estimate with "so this means...".
- Start with the simplest design that meets the numbers, then add parts only when a requirement demands them.
- When the interviewer asks "what about hot keys?" or "what if this dies?", treat it as an invitation to deep dive there, not as an attack.
- When a new constraint arrives, revisit requirements and estimates out loud before changing the diagram.
- In the first minute, name which familiar shape the problem resembles (read-heavy lookup, feed, chat, payments) so you reach for the right building blocks.

## Core idea

### Why the interview exists

Real systems are built from vague goals and constrained by budget, time and team size. A coding interview tests whether you can solve a well-defined problem. A design interview tests whether you can **turn an ambiguous problem into a defensible architecture**, which is what a senior engineer does daily. There is no single right answer, so interviewers look for a process:

- Do you ask questions before drawing boxes?
- Do you size the problem so that choices are justified by numbers?
- Do you know the standard building blocks (load balancer, cache, queue, database, CDN) and when each applies?
- Can you name the trade-off in every decision, and change your design when a requirement changes?
- Do you notice failure modes (a server dies, a region is down, a hot key)?

### The 4-step loop

```mermaid
flowchart LR
  A["1. Requirements<br/>functional + non-functional"] --> B["2. Estimates<br/>QPS, storage, bandwidth"]
  B --> C["3. High-level design<br/>API, data model, boxes"]
  C --> D["4. Deep dives<br/>bottlenecks, trade-offs"]
  D -.->|"new constraint"| A
```

The dotted arrow matters: a good interview loops. A new constraint from the interviewer ("now it must work across regions") sends you back to requirements and estimates, not just to patching the diagram.

### Step 1: Requirements (about 5 minutes)

**Functional requirements** (FRs) say what the system does: "a user can shorten a URL", "a user can follow another user and see a feed". **Non-functional requirements** (NFRs) say how well it does it: latency, availability, consistency, durability, scale, cost, security.

Ask, then write down, a short list. Typical questions:

| Area | Example questions |
| --- | --- |
| Users and scale | How many daily active users? Read-heavy or write-heavy? Global or one region? |
| Core features | Which 2 or 3 features matter most? What is explicitly out of scope? |
| Latency | What is acceptable p99 latency for the main read and write? |
| Availability | Is downtime acceptable? Target of 99.9% or 99.99%? |
| Consistency | Is it ok if a user sees data a few seconds stale? Any operation that must never double-apply (payments)? |
| Data | How long is data kept? Size per item? Can items be edited or deleted? |

Prioritise out loud: "I'll focus on creating and resolving short links. Analytics and custom aliases I'll treat as extensions." Scoping is itself graded. Trying to design every feature of a product in 40 minutes is a classic failure.

Make the NFR conflict explicit. For example, "a feed must load in under 200 ms and reflect posts within a few seconds" tells you eventual consistency is fine and caching is mandatory. "A balance must never go negative" tells you strong consistency on that path. This is where the **CAP** and **PACELC** ideas (see [[backend/distributed-systems-cap]]) enter the conversation naturally.

### Step 2: Estimates (about 5 minutes)

Do **back-of-the-envelope estimation** (see [[back-of-envelope-estimation]]) only as far as it changes decisions. You are answering: how many requests per second, how much storage over five years, how much bandwidth, and does it fit on one machine? Round aggressively. Say the assumptions out loud ("assume 100 million DAU, each does 5 reads and 0.1 writes per day").

The result is a decision input, not a trophy:

- 50 reads/s: a single database is fine; don't introduce Kafka.
- 100,000 reads/s: you need caching and read replicas.
- 10 TB/year of new data: plan for sharding or object storage.

### Step 3: High-level design (about 10 to 15 minutes)

Produce, in this order:

1. **API**: the 3 to 6 endpoints or RPCs that implement the functional requirements, with key parameters. Say REST, gRPC or GraphQL and why (see [[backend/rest-api-design]], [[backend/graphql-grpc]]).
2. **Data model**: the main entities, keys, and which database type fits (relational, key-value, wide-column, document, blob store). Mention the access patterns that drive the choice.
3. **Box diagram**: client, CDN or edge, load balancer, stateless application servers, caches, databases, queues and background workers. Trace one write path and one read path end to end.

```mermaid
flowchart TB
  C["Client"] --> CDN["CDN / edge"]
  CDN --> LB["Load balancer"]
  LB --> S1["App server"]
  LB --> S2["App server"]
  S1 --> Cache[("Cache")]
  S2 --> Cache
  S1 --> DB[("Primary DB")]
  DB --> R[("Read replica")]
  S1 --> Q["Queue"]
  Q --> W["Worker"]
```

Start with the simplest design that meets the numbers (a few stateless servers and one database), then evolve it. Interviewers like seeing a single-box design first and a justified path to scale ("at 10x we add a cache; at 100x we shard by user id").

### Step 4: Deep dives (about 15 to 20 minutes)

The interviewer usually steers you to one or two components. Pick the hardest part of the problem and go deep. Typical deep-dive axes:

- **Scaling the data tier**: sharding key choice, hot keys, resharding ([[sharding-partitioning]], [[consistent-hashing]]), replication and failover ([[replication]]).
- **Caching**: what to cache, invalidation, stampedes (see [[backend/caching]]).
- **Consistency and correctness**: idempotency, ordering, exactly-once illusions, transactions across services.
- **Failure handling**: retries with backoff, circuit breakers, graceful degradation (see [[backend/resilience-patterns]]).
- **Hot spots and fan-out**: celebrity users, viral content.
- **Operational concerns**: monitoring, alerting, deploys, data migrations (see [[backend/observability]]).

For every choice state the alternative and why you rejected it. "I choose a leader-follower setup with asynchronous replication. The cost is possible stale reads after failover, which is acceptable here because the feed is eventually consistent."

### What interviewers grade

Most companies use a rubric along these lines (names vary):

| Dimension | Strong signal | Weak signal |
| --- | --- | --- |
| Problem exploration | Clarifies scope, states assumptions, prioritises | Starts drawing immediately |
| Technical breadth | Picks fitting components, knows what each is for | Name-drops tools without reasons |
| Technical depth | Explains internals of 1 to 2 components (index structures, quorum, partitioning) | Everything stays at box level |
| Trade-off reasoning | "X because the requirement is Y; cost is Z" | Declares a tech as "best" |
| Scale and numbers | Uses estimates to justify design | Over-engineers for 1000x or under-engineers |
| Communication | Structured, checks in with interviewer, adapts to hints | Silent for minutes, or monologues past hints |
| Seniority calibration | Junior: working design. Senior: failure modes, ops, evolution. Staff: org and cost implications | Same depth regardless of level |

### Time boxing

A 45-minute slot, roughly:

| Minutes | Activity |
| --- | --- |
| 0 to 5 | Requirements and scope |
| 5 to 10 | Estimates and API |
| 10 to 25 | Data model and high-level design |
| 25 to 40 | Deep dives |
| 40 to 45 | Wrap-up: bottlenecks, monitoring, future work |

If the interviewer is happy to jump to a deep dive early, follow them. The skeleton is a safety net, not a script.

### Common problem archetypes

Most interview prompts are variations on a handful of shapes. Recognising the shape tells you which building blocks to reach for first.

| Archetype | Typical prompts | Dominant challenge | First tools to reach for |
| --- | --- | --- | --- |
| **Read-heavy lookup** | URL shortener, pastebin, key-value store | Low-latency reads, unique ID generation | Cache, read replicas, CDN, hash partitioning |
| **Feed and fan-out** | News feed, timeline, notifications | Fan-out on write vs on read, celebrity hot keys | Queues, precomputed feeds, hybrid push/pull |
| **Real-time messaging** | Chat, presence, live comments | Persistent connections, ordering, delivery guarantees | WebSockets, pub/sub, per-conversation partitioning |
| **Storage and sync** | File storage, photo sharing, video upload | Large blobs, chunking, dedup, metadata vs data split | Object store, CDN, resumable uploads |
| **Streaming and media** | Video platform, live streaming | Bandwidth, transcoding pipeline, adaptive bitrate | CDN, async workers, segment-based formats |
| **Search and ranking** | Typeahead, search engine, recommendations | Index build, relevance, freshness | Inverted index, tries, offline batch plus online serving |
| **Write-heavy ingestion** | Metrics, logging, analytics, IoT | Sustained write throughput, aggregation | Log-based queue (Kafka), batching, time-series or column stores, sharding |
| **Transactional and consistent** | Payments, booking, inventory | Correctness, idempotency, no double-spend | ACID database, idempotency keys, sagas, strong consistency |
| **Geospatial and matching** | Ride sharing, nearby places | Spatial indexing, real-time location updates | Geohash or quadtree, in-memory stores |
| **Infrastructure components** | Rate limiter, distributed lock, ID generator, scheduler | Correctness under concurrency and failure | Token bucket, consensus store, leases |

In the first minute say which archetype you think it is, and which requirement (read ratio, consistency, latency) will drive the design. Many real prompts blend two, for example a ride-sharing app is geospatial plus transactional.

## Example

### Worked opening for "Design a URL shortener" (first 10 minutes, spoken)

Requirements you might state after questions:

```text
Functional
  - POST /urls  {long_url, optional custom_alias, optional ttl} -> short_url
  - GET  /{code} -> 301/302 redirect to long_url
  Out of scope (for now): analytics dashboard, user accounts

Non-functional
  - Redirect p99 < 50 ms (the hot path), write p99 < 300 ms
  - Availability 99.99% for redirects, 99.9% for creation
  - Links should not collide; codes are not guessable
  - Reads : writes = 100 : 1
```

Estimates (illustrative, all assumptions stated):

```text
Assume 100M new links / month, 100:1 read ratio
Writes: 100M / (30 * 86,400 s) = ~40 writes/s
Reads : 40 * 100 = ~4,000 reads/s average; peak 3x = ~12,000/s
Storage: 100M * 12 months * 5 years = 6B links * ~500 B = ~3 TB
Short code length: 62^7 = 3.5 trillion  > 6B, so 7 base62 chars is plenty
```

Decision this drives: ~12k reads/s of tiny lookups fits a cache plus a key-value or sharded relational store; 3 TB over five years is comfortable for a few shards. The design is then a deep dive into code generation ([[unique-id-generation]]) and cache hit ratio. The full worked answer is in [[design-url-shortener]].

### A reusable checklist to keep in your head

```text
R  Requirements  : FR (top 3), NFR (latency, availability, consistency, scale), out of scope
E  Estimates     : QPS (avg+peak), storage/yr, bandwidth, memory for cache
A  API + data    : endpoints, entities, DB type per access pattern
H  High level    : box diagram, one write path, one read path
D  Deep dive     : pick the hardest 1-2 parts; alternatives and trade-offs
F  Failure       : what breaks, how we detect and recover
```

### Handling a mid-interview change

Interviewer: "Now the product goes global with 50 ms redirects everywhere."

A strong response revisits earlier steps instead of bolting something on: "That changes the read path. A single region cannot give 50 ms to Asia and Europe. Redirects are read-heavy and data is immutable after creation, so I would replicate the code to url mapping to regional read stores and put a CDN or edge cache in front. Writes can still go through one home region, accepting that a brand-new link may take a second to propagate. If we require custom aliases to be globally unique, creation needs a coordinated check in the home region." That answer reuses requirements (consistency needs), estimates (read ratio) and design in a few sentences.

## Pitfalls

- **Jumping to the diagram.** Drawing boxes in minute one hides that you never agreed on the problem. Spend the first five minutes on questions.
- **Buzzword soup.** Saying "Kafka, Redis, Cassandra, Kubernetes" without tying each to a requirement signals memorisation. Add every component only because a number or requirement demands it.
- **Over-engineering.** Designing for a billion users when the requirement is 10,000 shows poor calibration. Start simple and scale with justification.
- **No numbers.** If you never estimate, you cannot justify sharding, caching or choice of storage. Even rough numbers beat none.
- **Ignoring failure.** A design with no answer to "what if this node dies?" is incomplete. Mention redundancy, retries, timeouts and degradation for each critical component.
- **Silence.** The interviewer cannot grade thinking they cannot hear. Narrate, and check in ("Does this direction match what you want to dig into?").
- **Treating hints as attacks.** A question like "what about hot keys?" is a signal to deep dive there. Adopt the hint rather than defending your first idea.
- **Inventing facts about real systems.** If you do not know how a product implements something, say "I believe, but I'm not sure" and reason from first principles.

> **Note:** There is no single correct architecture. Two candidates can propose different designs and both pass if each is consistent with stated requirements and trade-offs. Contradicting your own requirements (claiming strong consistency with multi-region async replication, for example) is what fails.

## Revision questions

<details>
<summary>What are the four steps of a system design interview and what is the output of each?</summary>

Requirements (a prioritised list of functional and non-functional requirements plus out-of-scope items), estimates (QPS, storage, bandwidth and what they imply), high-level design (API, data model and a box diagram with read and write paths) and deep dives (detailed treatment of the hardest components with trade-offs and failure handling).

</details>

<details>
<summary>Why do you ask clarifying questions before designing, and which non-functional requirements matter most?</summary>

The prompt is deliberately ambiguous and the right architecture depends on the answers. The highest-impact NFRs are scale (users, QPS, data size), latency targets, availability target, and consistency needs, because they decide caching, replication, sharding and storage engine choices.

</details>

<details>
<summary>How do estimates influence a design? Give an example.</summary>

They decide whether complexity is justified. About 50 requests per second fits on one server and database, so adding a message queue or sharding is over-engineering. At 100,000 reads per second, you need a cache and read replicas, and 10 TB per year of new data pushes you toward sharding or blob storage.

</details>

<details>
<summary>The interviewer says "what if this database goes down?" How do you respond?</summary>

Treat it as a failure-mode deep dive. State the availability target, then describe replication with automatic failover (and its cost: possible loss of recent async writes), health checks and detection time, client retries with backoff, and what the system does while degraded, such as serving cached reads. Also mention backups and tested recovery.

</details>

<details>
<summary>How would you time-box a 45-minute design interview?</summary>

About 5 minutes on requirements, 5 on estimates and API, 10 to 15 on the data model and high-level design, 15 to 20 on deep dives, and a few minutes at the end to summarise bottlenecks, monitoring and next steps. Stay flexible and follow the interviewer's interest.

</details>

<details>
<summary>What separates a senior answer from a junior one?</summary>

A junior answer produces a working design with the right components. A senior answer also quantifies scale, makes explicit trade-offs, covers failure modes, consistency and operations (monitoring, deploys, migrations), and describes how the design evolves as load grows.

</details>

## Related

- [[backend/system-design]] for the fundamentals this framework applies
- [[back-of-envelope-estimation]] for the estimation step
- [[scalability-basics]] for scaling vocabulary
- [[design-url-shortener]] for a full worked case study
- [[case-studies]] for the list of worked designs
- [[backend/distributed-systems-cap]] for consistency and availability trade-offs
- [[backend/resilience-patterns]] for failure handling in deep dives
