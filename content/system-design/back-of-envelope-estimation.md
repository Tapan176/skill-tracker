---
title: "Back-of-the-envelope estimation"
summary: "Quick, rough capacity math for system design: latency numbers, powers of two, converting daily users into QPS, storage and bandwidth, plus a worked example and rules for rounding sensibly."
parent: null
order: 20
level: beginner
tags: [system-design, estimation, capacity]
updated: 2026-12-09
sources:
  - https://static.googleusercontent.com/media/research.google.com/en//people/jeff/stanford-295-talk.pdf
  - https://colin-scott.github.io/personal_website/research/interactive_latency.html
  - https://github.com/donnemartin/system-design-primer
  - https://sre.google/sre-book/table-of-contents/
---

## TL;DR

**Back-of-the-envelope estimation** means getting an answer within a factor of two or ten using round numbers and simple arithmetic, to decide what architecture a problem needs. Memorise a handful of numbers (powers of two, latency orders of magnitude, seconds per day), convert users into **QPS** (queries per second), storage and bandwidth, and use the results to justify choices such as caching, sharding or a CDN. Precision is not the goal; the order of magnitude is.

## Explained simply

### The problem, before any jargon

Someone says: "Design a photo app for 200 million users." Before you draw a single box, you need to know the size of the problem. Will one server cope, or do you need a thousand? Does the data fit on one disk, or does it need a fleet of machines? Requests per second of 100 and 100,000 need completely different designs.

You cannot look up the answer, and you do not need an exact one. **Back-of-the-envelope estimation** means getting an answer that is right within a factor of two or ten, using round numbers and simple arithmetic. The difference between 4,000 and 5,000 requests per second almost never changes the design. The difference between 5 and 5,000 changes everything. The skill is knowing which kind of difference you are looking at.

### The picture to keep in your head

Think of planning school lunch. You do not count sandwiches one by one. You say: "500 students, one lunch each, so about 500 lunches. The kitchen makes about 100 an hour, so I need five staff for an hour." If the real answer is 5 or 6 staff, nothing changes. If it were 500 staff, you would build a different kitchen.

The estimate has three outputs, which map onto the three questions of any design:

- **Throughput**: how many requests per second. The common unit is **QPS** (queries per second).
- **Storage**: how many bytes you must keep per year. This decides the database and whether you must split data across machines (**sharding**).
- **Bandwidth and memory**: how much data moves over the network each second, and how much a **cache** (a fast copy of hot data kept in memory) must hold.

If your numbers fit on one machine, you do not have a distributed-systems problem at all.

### Step by step: a small app on paper

Take an app with 1 million **DAU** (daily active users, the people who use it on a given day; **MAU** is the monthly count). Say each user does 10 actions a day, 1 in 10 of those actions creates a new post, and a post is about 500 bytes.

1. **Requests per day.** 1,000,000 users x 10 actions = 10,000,000 requests per day.
2. **Average QPS.** A day has 86,400 seconds, but round it to 100,000 (10^5) for speed. 10,000,000 / 100,000 = 100 per second. The exact figure is about 116, same ballpark. The shortcut to memorise: **1 million requests per day is about 12 per second**.
3. **Peak QPS.** Traffic is not flat. Multiply by 2 to 5 (here 3): about 350 per second at peak. You size for peak, not average.
4. **New posts per day.** 10,000,000 x 1/10 = 1,000,000 posts.
5. **Storage per day.** 1,000,000 x 500 bytes = 500 MB.
6. **Storage per year.** 500 MB x 365 is about 182 GB.
7. **Add overhead.** Replication (keeping copies for safety) is commonly 3x: about 550 GB. Add 10 to 30 percent for indexes. Roughly 600 to 700 GB.
8. **Bandwidth.** If a typical reply is 10 KB, 116 requests/s x 10 KB is about 1.2 MB/s, roughly 9 megabits per second.
9. **The decision.** 350 QPS and under a terabyte of data fits comfortably on a single modest database plus a standby. No sharding, no giant cache. The honest answer is "keep it simple."

Now rerun it for a photo app with 100 million DAU, each viewing 50 photos a day: that is 5 billion views a day, or about 58,000 QPS, and about 175,000 at peak (x3). That is a different animal and needs caches, CDNs and replicas. Same method, different conclusion.

### The numbers worth memorising

**Seconds**: 1 day is 86,400 (call it 10^5), 1 year is about 30 million (3 x 10^7).

**Sizes**: a thousand bytes is a KB, a million a MB, a billion a GB, a trillion a TB, a quadrillion a PB (using the decimal approximation everyone uses in interviews).

**Latency ratios** matter more than exact digits (they drift with hardware, so treat them as orders of magnitude):

- Main memory read: about 100 nanoseconds.
- SSD random read: about 16 to 100 microseconds, roughly 1,000 times slower than memory.
- Disk (HDD) seek: about 2 to 10 milliseconds, about 100,000 times slower than memory.
- Round trip inside one data centre: about 0.5 ms.
- Round trip across continents: about 150 ms.

These ratios produce the design rules: cache hot data in memory, avoid chatty calls between services, and put data near users with CDNs and regional replicas (see [[cdn-and-edge]]). Sequential reads are far cheaper than random ones, which is why logs are fast.

### Rules of thumb for one machine

These depend heavily on workload, so confirm them with a load test. A simple web server handles thousands to tens of thousands of requests per second. An app server that calls a database handles hundreds to low thousands. One database handles thousands to tens of thousands of simple queries per second. One Redis instance does on the order of 100,000 simple operations per second. A 1 Gbps link carries about 125 MB per second at best. If your estimate is within one order of magnitude of these, plan to scale out. Far below, one instance and a standby are enough.

### How to talk while you estimate

- Say each assumption out loud and round it: "300 million users, call it 3 x 10^8."
- Carry units on every line (requests/s, GB/day).
- Sanity-check the end: "20 PB for a startup sounds too big, I probably assumed too many uploads."
- Finish with a decision: "10 TB a year means we will need sharding in a few years, not on day one."

### How you will use this

- At the start of any design question: put numbers on QPS, storage and bandwidth before choosing components.
- To justify a cache (read QPS is high and data is hot) or a CDN (egress is huge).
- To reject over-engineering when the numbers are small.
- To catch absurd claims, in an interview or a design review, in under a minute.

## Core idea

### Why estimate at all

Design decisions depend on scale by orders of magnitude. 100 requests per second and 100,000 requests per second need different architectures, but the difference between 4,000 and 5,000 almost never matters. Estimation gives you three outputs:

1. **Throughput**: requests per second (average and peak).
2. **Storage**: bytes per year, which drives database choice and sharding.
3. **Bandwidth and memory**: network egress, and how much data a cache must hold.

If you can answer "does this fit on one machine?" you can decide whether the problem is a distributed-systems problem at all.

### Numbers to memorise

**Powers of two** (storage sizes; 1 KB is about 10^3 bytes, using the decimal approximation everyone uses in interviews):

| Power | Exact | Approx | Name |
| --- | --- | --- | --- |
| 2^10 | 1,024 | 1 thousand | 1 KB |
| 2^20 | 1,048,576 | 1 million | 1 MB |
| 2^30 | about 1.07 billion | 1 billion | 1 GB |
| 2^40 | about 1.1 trillion | 1 trillion | 1 TB |
| 2^50 | about 1.1 quadrillion | 1 quadrillion | 1 PB |

**Time conversions**:

| Unit | Seconds | Useful rounding |
| --- | --- | --- |
| 1 day | 86,400 | ~100,000 (10^5) |
| 1 month | ~2.6 million | ~2.5 million |
| 1 year | ~31.5 million | ~30 million (3 x 10^7) |

A handy shortcut: **1 million requests per day is about 12 requests per second** (1,000,000 / 86,400). So 100M per day is about 1,200 per second, and 1B per day is about 12,000 per second.

**Latency numbers** (the classic "latency numbers every programmer should know", originally from Jeff Dean and updated by others; they are order-of-magnitude figures for typical hardware and drift over time, so memorise the ratios rather than exact digits):

| Operation | Approx time |
| --- | --- |
| L1 cache reference | ~1 ns |
| Branch mispredict | ~3 ns |
| L2 cache reference | ~4 ns |
| Mutex lock/unlock | ~17 ns |
| Main memory reference | ~100 ns |
| Compress 1 KB (fast codec) | ~2 microseconds |
| Send 1 KB over a 1 Gbps network | ~10 microseconds |
| Read 4 KB randomly from SSD | ~16 to 100 microseconds |
| Read 1 MB sequentially from memory | ~10 to 50 microseconds |
| Round trip within the same data centre | ~0.5 ms |
| Read 1 MB sequentially from SSD | ~50 to 200 microseconds |
| Disk (HDD) seek | ~2 to 10 ms |
| Read 1 MB sequentially from HDD | ~1 to 5 ms |
| Round trip California to Netherlands | ~150 ms |

The ratios teach the design rules:

- Memory is about 1,000x faster than SSD random reads and about 100,000x faster than a spinning disk seek, so **cache hot data in memory**.
- A same-datacentre network hop (~0.5 ms) is about 5,000x a memory read, so **avoid chatty service calls** in the hot path.
- Crossing continents costs ~100 to 150 ms and speed of light sets a floor (about 67 ms one way for 20,000 km in fibre), so **put data near users** with CDNs and regional replicas (see [[cdn-and-edge]]).
- Sequential I/O is far cheaper than random I/O, which is why logs and LSM trees are fast.

### Availability numbers

Availability is covered in [[scalability-basics]], but you need the table for estimation too: 99.9% allows about 8.8 hours of downtime per year, 99.99% about 53 minutes, 99.999% about 5 minutes.

### The estimation pipeline

```mermaid
flowchart LR
  A["Users<br/>MAU, DAU"] --> B["Actions per user per day"]
  B --> C["Requests per day"]
  C --> D["Average QPS = per day / 86,400"]
  D --> E["Peak QPS = avg x 2 to 5"]
  C --> F["Bytes per request x requests"]
  F --> G["Storage per year"]
  F --> H["Bandwidth = QPS x bytes"]
```

#### Step by step

1. **Start from users.** **MAU** (monthly active users) and **DAU** (daily active users). A rough ratio of DAU to MAU for social apps is 20% to 60%. State your assumption.
2. **Actions per user per day** for each type: reads, writes, uploads.
3. **Requests per day** = DAU x actions.
4. **Average QPS** = requests per day / 86,400. Use 10^5 for speed.
5. **Peak QPS** = average x factor. Traffic is not flat. Use 2x for steady services and up to 5x or more for spiky ones (events, sales, morning commute). Size for peak, not average.
6. **Storage** = new items per day x size per item x 365 x retention years. Then multiply for replication (commonly 3x) and add 10 to 30% for indexes and overhead.
7. **Bandwidth** = QPS x average payload size. Separate ingress (writes) from egress (reads); egress usually dominates and costs money.
8. **Cache memory** = apply the **80/20 rule**: 20% of items serve 80% of reads, so cache about 20% of the daily read working set.

#### Typical object sizes (rough)

| Item | Size |
| --- | --- |
| Short text row (id, a few fields) | 100 B to 1 KB |
| Tweet-like post with metadata | ~300 B to 1 KB |
| JSON API response | 1 to 10 KB |
| Compressed image (thumbnail / photo) | 20 to 200 KB / 1 to 5 MB |
| Video, 1 minute at 1080p, typical streaming bitrate | ~10 to 40 MB |
| Log line | 100 to 500 B |

### Single-server capacity rules of thumb

These depend heavily on workload, hardware and software, so treat them as starting points to be validated by load tests, not facts:

- A well-tuned web server handling simple requests: thousands to tens of thousands of requests per second on a multi-core machine; realistic app servers with database calls: hundreds to low thousands.
- A single relational database on good hardware: roughly thousands to tens of thousands of simple queries per second; far fewer for heavy joins or writes with fsync.
- A single Redis instance: on the order of 100,000 simple operations per second (more with pipelining).
- A 1 Gbps network link: ~125 MB/s at best; 10 Gbps: ~1.25 GB/s.

If your estimated QPS is within one order of magnitude of these numbers, plan for scaling out; if far below, a single instance plus a standby is enough.

### How to talk while estimating

- State each assumption and round it ("say 300 million DAU, call it 3 x 10^8").
- Keep units in every line (requests/s, GB/day).
- Sanity-check at the end ("20 PB of photos for a startup seems high; I probably over-assumed upload rate").
- Point to the decision: "10 TB per year means sharding is needed in a few years but not on day one."

## Example

### Worked example: a photo-sharing app

Assumptions (all illustrative, say them out loud):

- 200 million MAU, 50% DAU = 100 million DAU
- Each DAU views 50 photos/day and uploads 0.1 photos/day on average (1 upload per 10 users)
- Average photo stored: 2 MB original plus 200 KB of derived sizes, call it 2.2 MB; average view serves a 200 KB image

**Traffic**

```text
Uploads/day  = 100M * 0.1          = 10M uploads/day
Upload QPS   = 10M / 86,400        ~ 115/s average  -> peak (x3) ~ 350/s
Views/day    = 100M * 50           = 5B views/day
View QPS     = 5B / 86,400         ~ 58,000/s average -> peak (x3) ~ 175,000/s
Read:write   = 5B : 10M            = 500 : 1
```

**Storage**

```text
Per day   = 10M * 2.2 MB           = 22 TB/day
Per year  = 22 TB * 365            ~ 8 PB/year
With 3x replication/erasure overhead ~ 1.5x (erasure coded) to 3x (replicated)
5-year    = ~40 PB raw before replication
```

Metadata (id, user, caption, timestamps) at ~500 B x 10M/day = 5 GB/day, about 1.8 TB/year. That fits a sharded database comfortably; the photos themselves belong in object storage (see [[storage-blob-and-file]]).

**Bandwidth**

```text
Egress  = 58,000 views/s * 200 KB  ~ 11.6 GB/s average = ~93 Gbps; peak ~ 280 Gbps
Ingress = 115 uploads/s * 2 MB     ~ 230 MB/s ~ 1.8 Gbps average
```

Conclusions this drives: egress of that size cannot come from origin servers; a **CDN** must serve most image bytes ([[cdn-and-edge]]). Image storage is petabyte-scale, so use object storage with tiering. Metadata is small enough for sharded SQL or a key-value store. Peak read QPS of 175k needs a cache for metadata.

**Cache memory**

```text
Hot working set: 20% of daily-viewed metadata
Metadata read per day: 5B views * 500 B = 2.5 TB/day (with repeats, unique items far fewer)
Cache 20% of ~1 TB unique daily metadata ~ 200 GB  -> a small Redis cluster
```

### The same math in code

```python
# estimate.py: run with python3 estimate.py
SECONDS_PER_DAY = 86_400

def qps(per_day: float) -> float:
    return per_day / SECONDS_PER_DAY

dau = 100e6
views_per_user = 50
uploads_per_user = 0.1
peak_factor = 3

view_qps = qps(dau * views_per_user)
upload_qps = qps(dau * uploads_per_user)
egress_bps = view_qps * 200e3 * 8          # bytes -> bits
storage_per_year_pb = dau * uploads_per_user * 2.2e6 * 365 / 1e15

print(f"view QPS avg {view_qps:,.0f}, peak {view_qps*peak_factor:,.0f}")
print(f"upload QPS avg {upload_qps:,.0f}")
print(f"egress avg {egress_bps/1e9:,.0f} Gbps")
print(f"storage/year {storage_per_year_pb:,.1f} PB")
# view QPS avg 57,870, peak 173,611
# upload QPS avg 116
# egress avg 93 Gbps
# storage/year 8.0 PB
```

### Quick check: does the database fit on one machine?

```text
Metadata: 10M rows/day * 500 B = 5 GB/day -> 1.8 TB/year.
One modern server can hold several TB of NVMe, but at 5 years = ~9 TB with indexes
and 3 replicas for availability, plus write rate 115/s (trivial).
Verdict: storage is the constraint, not QPS. Shard by user_id when approaching
the single-node disk or backup-window limit, see sharding-partitioning.
```

## Pitfalls

- **False precision.** Writing "57,870.37 QPS" signals you do not understand the exercise. Round to 58k and move on.
- **Using average instead of peak.** Systems fail at peak. Always compute a peak factor and state it.
- **Forgetting replication and overhead.** Raw data x 3 replicas x index overhead can multiply storage by 4 or more.
- **Mixing bits and bytes.** Network is quoted in bits per second (Gbps), storage in bytes. Multiply bytes by 8.
- **Ignoring read/write skew.** Most consumer systems are heavily read-dominated. Compute reads and writes separately; they scale differently.
- **Estimating without a decision.** If the number does not change a design choice, stop. Estimation exists to justify choices.
- **Treating latency numbers as exact.** They are order-of-magnitude and vary by hardware generation and cloud. Use ratios.
- **Not sanity-checking.** If your result says one small startup needs 100 PB or 10 servers for a billion users, re-check units and assumptions.

> **Note:** Interviewers care more about your method and assumptions than the final number. A clearly stated assumption that is off by 3x is fine; an unstated assumption that hides a wrong order of magnitude is not.

## Revision questions

<details>
<summary>Roughly how many requests per second is 1 million requests per day, and 1 billion per day?</summary>

A day has about 86,400 (~10^5) seconds. 1 million per day is about 12 requests per second; 1 billion per day is about 12,000 per second on average. Peak is typically 2 to 5x the average.

</details>

<details>
<summary>Name the order of magnitude of memory access, SSD random read, same-datacentre round trip and cross-continent round trip.</summary>

Memory about 100 nanoseconds, SSD random read tens of microseconds, same-datacentre network round trip about 0.5 milliseconds, cross-continent round trip about 100 to 150 milliseconds. These ratios justify caching, avoiding chatty calls, and placing data near users.

</details>

<details>
<summary>How do you estimate storage for 10 million new items per day of 1 KB each, kept 5 years with 3x replication?</summary>

10M x 1 KB = 10 GB per day. Times 365 times 5 years is about 18 TB. Times 3 replicas is about 55 TB, and add 20 to 30% for indexes and overhead for roughly 70 TB. That is manageable with a handful of nodes; the write rate of about 116 per second is trivial.

</details>

<details>
<summary>Why size for peak and not average QPS, and how do you pick a peak factor?</summary>

Traffic varies by time of day and events, and a system overloaded at peak fails exactly when it matters. Use roughly 2x for steady services, 3 to 5x or more for diurnal or spiky ones, based on known patterns such as lunchtime, launches or sales.

</details>

<details>
<summary>How would you estimate the cache size needed for a read-heavy service?</summary>

Compute the data read per day (unique items x size), then apply the 80/20 rule: cache about the hottest 20% of the daily working set. For metadata of 1 TB unique per day, a 200 GB cache holds most hits. Validate with expected hit ratio and eviction policy ([[backend/caching]]).

</details>

<details>
<summary>1.8 Gbps of average upload traffic: why is that also a design hint?</summary>

It tells you the write path needs serious ingress capacity, multi-part or direct-to-object-storage uploads (pre-signed URLs) rather than proxying through app servers, and it shows egress, usually 50x or more larger in read-heavy products, is the real cost driver, which points to a CDN.

</details>

## Related

- [[system-design-interview]] for where estimation fits in the framework
- [[scalability-basics]] for availability nines and scale-up versus scale-out
- [[cdn-and-edge]] for offloading egress bandwidth
- [[storage-blob-and-file]] for petabyte-scale object storage
- [[sharding-partitioning]] for when data outgrows one node
- [[backend/caching]] for sizing and using caches
- [[design-url-shortener]] for a full estimate-driven design
