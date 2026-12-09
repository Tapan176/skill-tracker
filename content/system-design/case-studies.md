---
title: "Case studies overview"
summary: "How to work through system design case studies, the reusable building blocks (cache, queue, shard, CDN, fanout), a table of which pattern appears in which design, and a repeatable framework for any new prompt."
parent: null
order: 200
level: intermediate
tags: [system-design, interview, case-studies]
updated: 2026-12-09
sources:
  - https://github.com/donnemartin/system-design-primer
  - https://dataintensive.net/
  - https://sre.google/sre-book/table-of-contents/
  - https://aws.amazon.com/builders-library/
---

## TL;DR

Every system design interview prompt ("design X") is built from the same small set of **building blocks**: load balancer, cache, database, queue, blob store, CDN, search index, ID generator. Case studies teach you which blocks to pick and why. Use one repeatable framework (requirements, estimates, API, data model, high-level design, deep dives, trade-offs), practise each case until you can draw it in 35 minutes, and notice the patterns that repeat.

## Explained simply

### The problem, before any jargon

A system design interview prompt sounds enormous: "Design a chat app for 500 million users." There is no single right answer, and nobody expects you to know one. People who freeze usually think they must invent something brand new on the spot, or that they must have memorised the exact diagram for this exact product.

Neither is true. Almost every "design X" prompt is built from the same small set of parts, combined under different constraints. A **case study** is practice at the combining: it fixes a product, forces you to make decisions (which database, where does the cache go, what breaks at ten times the load), and teaches you to pick parts for reasons. The goal is a way of thinking you can reuse on a prompt you have never seen.

### The picture to keep in your head

Think of planning a restaurant.

- First you ask who will eat and how many (**requirements** and **estimates**).
- Then you decide the menu (the **API**: what customers can ask for) and how the pantry is organised (the **data model**).
- Then you draw the kitchen: stations, the pass, who hands plates to whom (the **high-level design**).
- Finally you decide how to survive Saturday night: the rush, a broken oven, a missing cook (**scaling, trade-offs and failures**).

The kitchen equipment is the **building blocks**, and there are only a dozen or so kinds:

- **Load balancer**: spreads requests across servers ([[load-balancing]]).
- **API gateway**: one front door for auth, limits and routing ([[api-gateway-service-discovery]]).
- **Cache**: a fast copy of hot data to cut latency and database load.
- **Relational database**: transactions and joins, strong consistency.
- **Wide-column or key-value store**: huge write throughput, access by key.
- **Message queue or log**: decouples parts, buffers bursts and retries (Kafka, SQS).
- **Blob store**: cheap, durable storage for large files ([[storage-blob-and-file]]).
- **CDN**: serves static files and video from locations near users ([[cdn-and-edge]]).
- **Search index**: text search, filters, ranking ([[search-and-indexing-at-scale]]).
- **ID generator**: unique, sortable IDs ([[unique-id-generation]]).

Where the analogy breaks: a restaurant has a fixed menu, but in a design interview the interviewer will change a constraint mid-way ("now we need strong consistency", "100 times the writes") to see whether you understand why each box is there.

### Step by step: a new prompt in two minutes

The prompt: "Design a service that shortens file-share links and expires them after 7 days." Apply the seven-step framework.

1. **Requirements.** Functional (what it does): create a link, redirect, expire after 7 days. Non-functional (how well): redirect p99 (99 percent of requests) under 100 ms, 99.9 percent availability, links must not be guessable. Write down what is out of scope.
2. **Estimates.** Assume 10 million new links a day. 10,000,000 / 86,400 is about 115 writes per second. If reads outnumber writes 100 to 1, that is about 11,500 reads per second. Storage: 10M links/day x 7 days x 500 bytes = 35 GB of live data. That is tiny.
3. **API.** Two calls: `POST /links` (returns a short code) and `GET /{code}` (redirects).
4. **Data model.** Key is the short code, value is the target URL plus expiry time. Access is always by key, so a key-value store fits.
5. **High-level design.** Client, load balancer, app servers, a cache in front of a key-value store.
6. **Deep dives.** The two hard parts. Guessability: use random 8-plus-character codes, not sequential numbers. Cleanup: use the store's built-in expiry (DynamoDB TTL or Redis EXPIRE).
7. **Trade-offs and failures.** What if the cache is empty after a restart? What if one region goes down? What changes at 10x?

Notice what happened. The prompt was new, but the estimates showed that one sharded key-value store plus a cache is enough, and pattern recognition did the rest: this is [[design-url-shortener]] plus a time-to-live.

### Patterns that keep reappearing

A handful of ideas show up across the designs:

- **Cache-aside plus TTL**: read from the cache, fall back to the database on a miss, and let entries expire. Used in the URL shortener and the news feed.
- **Hash-based sharding**: pick a machine by `hash(key) mod N` or by consistent hashing ([[consistent-hashing]]).
- **Fanout on write versus on read**: precompute each follower's feed when someone posts, or build it when the follower opens the app ([[design-news-feed]]).
- **Queue for async work**: accept the request quickly, process it later, retry on failure (notifications, video transcoding).
- **Idempotency keys**: make retries safe so nothing happens twice ([[idempotency-exactly-once]]).
- **Token bucket**: a counter that refills over time, used for rate limits ([[design-rate-limiter]]).
- **Reservation with expiry**: hold a scarce thing temporarily ([[design-ticket-booking]]).

### The choices behind almost every deep dive

- Consistency versus availability and latency. Money and stock want strong consistency. Likes and feeds tolerate being a little stale.
- Read-heavy versus write-heavy. Read-heavy: cache, replicas, precompute. Write-heavy: partition, append-only logs, batching.
- Latency versus cost. Precomputing is fast but uses storage.
- Push versus pull. Who does the work, and when.
- Simple versus scalable. Start with the simplest design that meets your numbers, and scale the part that breaks.

### How you will use this

- On any new prompt: say the seven steps aloud in order, and spend most of your time on the two hardest components.
- Study each case in a four-day rhythm: read it and redraw the diagram from memory, redo the estimates, explain the hardest part aloud in five minutes, then redo the whole design in 35 minutes a week later.
- Never say "use Redis" and stop. Say which structure, what time-to-live, what happens on a miss, and what you give up.
- Before the end, name failure modes (a dead node, a full queue, a lost region) and what you would change at 10x.

## Core idea

### What a case study is for

Reading the theory of caching or sharding is not enough; interviews ask you to **combine** parts under constraints. A case study fixes a product ("a chat app for 500 million users"), then forces decisions: which database, where to put the cache, what breaks at 10x. The goal is not to memorize the "correct" answer (there is none) but to practise **reasoning from requirements to design and defending trade-offs**.

### The framework used in every case study here

```mermaid
flowchart LR
  A["1 Requirements: functional + non-functional"] --> B["2 Estimates: QPS, storage, bandwidth"]
  B --> C["3 API design"]
  C --> D["4 Data model"]
  D --> E["5 High-level diagram"]
  E --> F["6 Deep dives on the hard parts"]
  F --> G["7 Trade-offs, failures, scaling"]
```

1. **Requirements.** Split into **functional** (what the system does) and **non-functional** (availability, latency, consistency, durability, scale). Ask clarifying questions and write the scope down. State what is out of scope.
2. **Estimates.** Do quick numbers (see [[back-of-envelope-estimation]]): daily active users, requests per second (QPS), read/write ratio, storage per day times retention, bandwidth. The numbers decide the architecture: 100 QPS fits one database; 500,000 QPS does not.
3. **API.** A handful of endpoints or RPCs with parameters and pagination. It pins down the scope.
4. **Data model.** Entities, keys, access patterns, and the database choice that follows from them.
5. **High-level design.** A box diagram that works end to end for the main flows.
6. **Deep dives.** The two or three genuinely hard parts (for a chat app: delivery guarantees and fanout; for a URL shortener: ID generation). Interviewers steer you here.
7. **Trade-offs and failure modes.** Single points of failure, hot keys, what happens in a regional outage, cost, what you would change at 10x scale.

See [[system-design-interview]] for how to pace the 45 minutes.

### Common building blocks

| Block | Job | Typical choices | Topics |
| --- | --- | --- | --- |
| Load balancer | Spread requests, health checks | L4/L7: NGINX, Envoy, cloud LB | [[load-balancing]] |
| API gateway | Auth, rate limit, routing | Kong, Envoy, cloud gateways | [[api-gateway-service-discovery]] |
| Cache | Cut latency and database load | Redis, Memcached, CDN | [[backend/caching]] |
| Relational DB | Transactions, joins, strong consistency | PostgreSQL, MySQL | [[databases/postgresql]] |
| Wide-column / KV store | Massive write throughput, key access | Cassandra, DynamoDB | [[databases/cassandra]], [[databases/dynamodb]] |
| Message queue / log | Decouple, buffer, retry, fan out | Kafka, SQS, RabbitMQ | [[messaging/kafka]] |
| Blob store | Large files, cheap durable storage | S3, GCS | [[storage-blob-and-file]] |
| CDN | Serve static/video near users | CloudFront, Cloudflare, Fastly | [[cdn-and-edge]] |
| Search index | Text, filters, ranking | Elasticsearch, OpenSearch | [[search-and-indexing-at-scale]] |
| ID generator | Unique, sortable IDs | Snowflake, UUIDv7, counters | [[unique-id-generation]] |
| Real-time channel | Push to clients | WebSocket, SSE, long polling | [[realtime/realtime-overview]] |
| Coordination | Leader election, locks, config | etcd, ZooKeeper, Raft | [[consensus-raft]] |

### Where each pattern appears

| Pattern | Idea | Appears in |
| --- | --- | --- |
| **Cache-aside plus TTL** | Read from cache, fall back to DB | [[design-url-shortener]], [[design-news-feed]], [[design-typeahead-leaderboard]] |
| **Hash-based sharding** | `hash(key) mod N` or consistent hashing | URL shortener, [[design-key-value-store]], chat, [[design-ticket-booking]] |
| **Fanout on write vs read** | Precompute per-follower feeds or compute at read | [[design-news-feed]], [[design-chat-system]] (group fanout), [[design-notification-system]] |
| **Queue for async work** | Accept fast, process later with retries | Notifications, [[design-video-streaming]] transcoding, [[design-web-crawler]], payments |
| **Idempotency keys** | Safe retries without double effects | [[design-payment-system]], notifications, rate-limited APIs ([[idempotency-exactly-once]]) |
| **Token bucket / sliding window** | Limit request rates | [[design-rate-limiter]], API gateways |
| **Persistent connections** | Server push over WebSocket | [[design-chat-system]], presence, live scores |
| **CDN plus object storage** | Serve big static content from the edge | [[design-video-streaming]], images in feeds |
| **Pre-aggregation / materialized views** | Compute expensive results ahead | Leaderboards, feed ranking, analytics counters |
| **Bloom filter** | Cheap "definitely not present" check | Crawler dedupe, cache penetration ([[probabilistic-data-structures]]) |
| **Leader election / consensus** | One decision-maker for correctness | Key-value store, locks, ticket reservation |
| **Reservation with expiry** | Hold a scarce resource temporarily | [[design-ticket-booking]], ride matching ([[design-ride-sharing]]) |

### The big trade-off axes

Almost every deep dive reduces to one of these choices:

- **Consistency vs availability and latency** (CAP/PACELC; see [[consistency-models]]). Money and inventory want strong consistency; feeds and likes tolerate eventual.
- **Read-heavy vs write-heavy.** Read-heavy: cache, replicas, precompute. Write-heavy: partition, append-only logs, batching, LSM-based stores.
- **Latency vs cost.** Precomputing everything is fast but wastes storage; computing on demand is cheap but slow.
- **Push vs pull.** Who does the work and when (fanout on write vs read, WebSocket vs polling).
- **Exactly-once vs at-least-once plus idempotency.** In practice you build the second and get the effect of the first.
- **Simple vs scalable.** Start with the simplest design that meets the numbers; scale up the part that breaks.

### The case studies in this roadmap

| Case study | Level | Core challenge | Key ideas |
| --- | --- | --- | --- |
| [[design-url-shortener]] | Intermediate | Unique short IDs at scale, very read-heavy | base62, ID generation, 301 vs 302, caching |
| [[design-rate-limiter]] | Intermediate | Correct counting across many servers | Token bucket, sliding window, Redis Lua |
| [[design-notification-system]] | Intermediate | Multi-channel delivery with retries | Queues, templates, dedupe, preferences |
| [[design-chat-system]] | Advanced | Real-time delivery, ordering, offline | WebSocket gateways, Cassandra, receipts |
| [[design-news-feed]] | Advanced | Personalized timeline for huge fanout | Fanout hybrid, ranking, caching |
| [[design-video-streaming]] | Advanced | Heavy media processing and delivery | Transcoding, HLS/DASH, CDN |
| [[design-ride-sharing]] | Advanced | Geo matching in real time | Geospatial index, location updates |
| [[design-key-value-store]] | Advanced | Distributed storage internals | Consistent hashing, quorum, gossip |
| [[design-web-crawler]] | Advanced | Politeness and scale | Frontier queue, dedupe, robots.txt |
| [[design-payment-system]] | Advanced | Correctness with money | Idempotency, ledger, reconciliation |
| [[design-typeahead-leaderboard]] | Intermediate | Low-latency ranking structures | Tries, sorted sets, top-K |
| [[design-ticket-booking]] | Advanced | Contention on scarce inventory | Holds, locks, queues |

## Example

### Applying the framework in two minutes to an unseen prompt

Prompt: "Design a service that shortens file-share links and expires them after 7 days."

```
Requirements:  create link (functional), redirect (functional), expiry 7d (functional)
               p99 redirect < 100 ms, availability 99.9%, links not guessable (non-functional)
Estimates:     10M new links/day -> ~115 writes/s; read:write 100:1 -> ~11,500 reads/s
               storage: 10M x 7d x 500 B = ~35 GB live data (tiny)
Pattern match: this is the URL shortener plus TTL
               -> reuse: ID generation, cache-aside, KV store with TTL (DynamoDB TTL or Redis EXPIRE)
Hard part:     guessability (use random 8+ char base62, not sequential) and cleanup of expired rows
```

Notice the exercise: the prompt was new, but the estimates decided the design (a single sharded KV store plus cache is enough), and pattern recognition did the rest.

### A study plan per case study

```
Day 1  Read the case study; close it; redraw the high-level diagram from memory.
Day 2  Redo the estimates without looking; compare.
Day 3  Explain the hardest deep dive aloud in 5 minutes (record yourself).
Day 7  Re-attempt the whole design in 35 minutes, then list 3 failure modes and 3 scaling steps.
```

## Pitfalls

- **Jumping to technology.** Naming Kafka and Cassandra in minute two, before requirements, signals pattern-matching without reasoning.
- **Skipping the numbers.** Without estimates you cannot justify sharding or caching; the interviewer will ask "how many QPS?".
- **Memorizing diagrams.** Interviewers change one constraint (strong consistency, 100x writes) to test whether you understand why each box exists.
- **Designing everything at equal depth.** Spend most time on the two hardest components; keep the rest shallow.
- **Hiding trade-offs.** State what you give up with each choice, and what you would do at 10x scale.
- **Ignoring failure.** Always discuss what happens when a node, a queue, or a region fails, and how data is recovered.
- **Treating tools as magic.** "Use Redis" is not an answer; say which structure, what TTL, what eviction, what happens on a miss.

> **Note:** Interviewers grade communication as much as the final diagram. Think aloud, confirm assumptions, and checkpoint ("Does this scope match what you had in mind?") before going deep.

## Revision questions

<details>
<summary>Walk me through the framework you use for a system design question.</summary>

Clarify functional and non-functional requirements and scope, estimate QPS, storage and bandwidth, define the API, design the data model and storage choice, draw the high-level architecture, deep-dive the hardest components, then discuss trade-offs, failure modes and scaling to 10x.

</details>

<details>
<summary>Which building blocks appear in almost every large-scale design, and what does each solve?</summary>

Load balancer (distribution and health), cache (latency and database offload), database with sharding and replication (storage and scale), queue or log (decoupling, buffering, retries), blob store plus CDN (large static content), search index (text queries), and an ID generator (unique keys). Each addresses a specific bottleneck revealed by the estimates.

</details>

<details>
<summary>What is the difference between fanout-on-write and fanout-on-read, and where is each used?</summary>

Fanout-on-write precomputes each recipient's view when content is created (fast reads, expensive writes, bad for users with millions of followers). Fanout-on-read computes the view at request time (cheap writes, slower reads). News feeds and group chat use hybrids: push for normal users, pull for celebrities or large groups.

</details>

<details>
<summary>The interviewer says "now make it strongly consistent". What do you reconsider?</summary>

Replication mode (synchronous or quorum, consensus-based leader), the database choice (a relational or consensus-backed store instead of eventually consistent), cache strategy (write-through or invalidate carefully), and the latency and availability cost, especially across regions, as described by CAP and PACELC.

</details>

<details>
<summary>Why do estimates matter if the numbers are rough?</summary>

Orders of magnitude drive structural decisions: whether one database suffices, whether you need sharding, whether a cache has to hold the working set, whether bandwidth needs a CDN. Being off by 20 percent changes nothing; being off by 1000x changes the architecture.

</details>

## Related

- [[system-design-interview]] for pacing and communication tips
- [[back-of-envelope-estimation]] for the numbers toolkit
- [[scalability-basics]] for scaling vocabulary
- [[design-url-shortener]] as the best first case study
- [[design-chat-system]] and [[design-news-feed]] for fanout patterns
- [[backend/system-design]] for the introductory overview
