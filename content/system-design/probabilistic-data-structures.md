---
title: "Bloom filters, HyperLogLog and Count-Min Sketch"
summary: "Trading exactness for tiny memory: Bloom, counting and cuckoo filters for membership, HyperLogLog for distinct counts, Count-Min Sketch and Top-K for frequencies, MinHash and t-digest, with error math and uses."
parent: null
order: 110
level: advanced
tags: [system-design, probabilistic, bloom-filter, hyperloglog]
updated: 2026-12-09
sources:
  - https://redis.io/docs/latest/develop/data-types/probabilistic/
  - https://redis.io/docs/latest/commands/pfadd/
  - https://algo.inria.fr/flajolet/Publications/FlFuGaMe07.pdf
  - https://sites.google.com/site/countminsketch/
  - https://www.cs.cmu.edu/~dga/papers/cuckoo-conext2014.pdf
  - https://en.wikipedia.org/wiki/Bloom_filter
---

## TL;DR

**Probabilistic data structures** answer questions about huge data sets using a small, fixed amount of memory, accepting a small, controllable error. A **Bloom filter** says "definitely not present" or "probably present". **HyperLogLog** estimates how many distinct items you have. **Count-Min Sketch** estimates how often each item occurred. They show up in cache-penetration defence, unique-visitor counts, heavy-hitter detection and database internals.

## Explained simply

### The problem, before any jargon

Some questions about big data sets look easy but get expensive when the data is huge. "Have I seen this ID before?" "How many different visitors came today?" "How many times did this IP address hit us?" The exact answer needs a list of every item, and with a billion items that list takes tens of gigabytes. It will not fit on every server, and it is too slow to consult on every request.

Very often you do not need the exact answer. A cache that is wrong 1 time in 100 still saves 99% of database lookups, and a dashboard saying "about 1.2 million unique visitors" is as useful as "1,203,417". **Probabilistic data structures** make that trade: they use a small, fixed amount of memory and give an answer with a small error you choose in advance.

All of them rely on a **hash function**: a function that turns any input (a name, a URL) into a number that looks random but is always the same for the same input. "cat" always maps to the same number, and different inputs spread evenly across the range.

### The picture to keep in your head

Picture the door staff of a very busy club, who are not allowed to keep a guest list.

- **The bouncer's light switches (Bloom filter).** On the wall is a row of `m` switches, all off. For each guest admitted, the bouncer runs the name through `k` hash functions, each giving a switch number, and flips those switches on. Later, to check "was this person admitted?", he looks at the same `k` switches. If any is off, the answer is **definitely not**. If all are on, the answer is **probably yes**, because other guests may have turned those switches on. A wrong "probably yes" is a **false positive**. A wrong "definitely not" can never happen (a **false negative**), as long as no switch is ever turned off.
- **Guessing the crowd from a lucky streak (HyperLogLog).** Each guest flips a fair coin until it lands tails. Getting 10 heads in a row happens about once in 2^10 = 1,024 tries, so if the longest streak tonight is 10, about a thousand different people probably came. One streak is a noisy guess, so the staff split guests into many groups by the first part of their hash, record the longest streak per group (each record is a **register**), and average the groups. Because the same person always produces the same hash, counting them twice changes nothing. The number of distinct items is called the **cardinality**, and that is what HyperLogLog estimates.
- **Shared tally boards (Count-Min Sketch).** To count how many drinks each guest ordered, there are `d` small boards, each with `w` columns. Each board has its own hash function that sends a name to one column. Each order adds one mark to that name's column on every board. Different names sometimes share a column, so a column can only have *extra* marks, never fewer. To read a name's count, take the **minimum** across the boards: the least crowded column is the best guess, and it is never below the true number.

Where the analogy breaks: real structures use a handful of fast hash functions rather than coins, and the error rate is set by the maths of the sizes, not by luck alone.

### Step by step: a tiny Bloom filter

Ten switches numbered 0 to 9, `k = 3` hash functions. The hash outputs below are made up for the example; a real hash would produce them from the name.

| Step | Action | Hash positions | Switches on afterwards |
| --- | --- | --- | --- |
| 1 | add "cat" | 2, 4, 7 | 2, 4, 7 |
| 2 | add "dog" | 1, 4, 8 | 1, 2, 4, 7, 8 |
| 3 | check "fox" | 3, 4, 7 | switch 3 is off: definitely not added |
| 4 | check "cat" | 2, 4, 7 | all on: probably added (correct) |
| 5 | check "cow" | 2, 7, 8 | all on: probably added (wrong, false positive) |

"cow" was never added, but "cat" turned on 2 and 7 and "dog" turned on 8. That is how false positives happen. The more items you add to a fixed number of switches, the more switches are on and the more often this happens, so you size the filter for the largest number of items you expect.

### How big they need to be

- **Bloom filter**: about 9.6 bits per item for a 1% false-positive rate, with 7 hash functions. For 1 million items that is about 9.6 million bits, or 1.2 MB. For 0.1% it is 14.4 bits per item and 10 hash functions.
- **HyperLogLog**: Redis uses 16,384 registers in up to 12 KB per key and gets about 0.81% standard error, whether you count a thousand or a billion items.
- **Count-Min Sketch**: with columns `w = ceil(e / epsilon)` and boards `d = ceil(ln(1 / delta))`, the estimate is too high by at most epsilon times the total count, with probability at least 1 minus delta. With epsilon 0.001 and delta 0.01 that is 2,719 columns by 5 boards, about 13,600 counters, no matter how many different items you count.

### What each one cannot do

- A plain Bloom filter cannot delete, because turning a switch off might erase other items. A **counting Bloom filter** (counters instead of switches) or a **cuckoo filter** supports deletes.
- HyperLogLog cannot list the members or remove one. It can **merge**: take the larger value of each register, and you get the distinct count of the combined sets. That is how daily counts become a weekly count.
- Count-Min Sketch is good at large counts (**heavy hitters**) and poor at rare items, where the extra marks swamp the true count.

### When you will meet this

- **Cache penetration**: requests for IDs that do not exist skip the cache and hammer the database. A Bloom filter of valid IDs in front rejects "definitely not" instantly.
- **Databases built on LSM trees** (Cassandra, RocksDB): a Bloom filter per file lets reads skip files that cannot contain the key.
- **Unique visitors, distinct search terms**: HyperLogLog via Redis `PFADD`, `PFCOUNT`, `PFMERGE`, or `APPROX_COUNT_DISTINCT` in BigQuery.
- **Trending hashtags, top talkers, hot keys**: Count-Min Sketch plus a small heap of the top K.
- **Web crawlers** asking "have I seen this URL?" with a Bloom filter.

## Core idea

### Why approximate

Storing 1 billion user IDs exactly in a hash set takes tens of gigabytes. A Bloom filter for the same set at 1% error needs about 1.2 GB; HyperLogLog counts the distinct ones in about 12 KB with roughly 0.8% standard error. When the answer drives a cache decision, a dashboard or an alert, a 1% error is fine and the memory saving lets the structure live in RAM, on every node, or in a request path.

All of them rely on **hash functions**: functions that map any input to a number that looks random and is uniform. Good practice uses fast non-cryptographic hashes (MurmurHash3, xxHash) with different seeds.

### Bloom filter

A **Bloom filter** is a bit array of `m` bits, all zero, plus `k` hash functions.

- **Add x**: compute `k` positions `h1(x) ... hk(x) mod m` and set those bits to 1.
- **Query x**: check the same `k` bits. If any bit is 0, x is **definitely not** in the set. If all are 1, x is **probably** in the set (those bits might have been set by other items: a **false positive**).
- **No false negatives**, as long as you never delete.

```mermaid
flowchart LR
  X["add 'cat'"] --> H1["h1 = 2"] --> B["bits: 0 0 1 0 1 0 0 1 0"]
  X --> H2["h2 = 4"] --> B
  X --> H3["h3 = 7"] --> B
```

Sizing (n items, target false-positive rate p):

- Bits: `m = -n * ln(p) / (ln 2)^2`, about 9.6 bits per item for p = 1%, 14.4 bits for 0.1%.
- Hash count: `k = (m/n) * ln 2`, about 7 for 1%.
- False-positive rate after n inserts: about `(1 - e^(-kn/m))^k`.

The filter degrades if you insert more than planned: size for the expected maximum.

**Variants**

| Variant | What it adds | Cost | Use |
| --- | --- | --- | --- |
| Standard Bloom | Add and query | About 10 bits per item at 1% | Static or append-only sets |
| Counting Bloom | Counters instead of bits allow delete | 3 to 4 times larger | Sets with removal |
| Scalable Bloom | Chains filters as the set grows | Slightly higher error and cost | Unknown cardinality |
| Cuckoo filter | Supports delete, stores fingerprints, often better below 3% error | Insert can fail when near full | Dynamic membership |
| Quotient filter | Cache-friendly, supports delete, merge, resize | More complex | Disk or SSD based |
| Blocked Bloom | All k bits in one cache line | Slightly higher error | High-speed in-memory |
| Xor / Ribbon filters | Static, smaller and faster than Bloom | Build once, immutable | Read-only sets such as LSM SSTable files |

**Uses.** (1) **Cache penetration** protection: requests for IDs that do not exist bypass the cache and hit the database; put a Bloom filter of valid IDs in front, reject "definitely not present" immediately (see [[backend/caching]]). (2) **LSM-tree databases** (Cassandra, RocksDB, HBase) keep a Bloom filter per SSTable so reads skip files that cannot contain the key. (3) **Crawlers**: have I seen this URL ([[design-web-crawler]])? (4) **Safe browsing / password blocklists**, **username availability**, **spam**. (5) **Distributed joins**: send a filter instead of a key list.

### HyperLogLog

Problem: count **distinct** elements (the **cardinality**) in a stream, such as unique visitors. An exact set needs memory proportional to the count.

**Intuition**: hash each item to random bits. In random data, a hash starting with `k` leading zeros happens about once in `2^k` items. If the longest run of leading zeros you have seen is 10, you have probably seen about 2^10 distinct items. One observation is noisy, so **HyperLogLog (HLL)** splits items into `m` buckets (registers) by the first `p` hash bits (m = 2^p), keeps in each register the maximum leading-zero count of the rest, and combines registers with a **harmonic mean** to reduce the effect of outliers, plus small and large range corrections.

- Memory: `m` registers of 5 or 6 bits. Redis uses 2^14 = 16384 registers, up to 12 KB per key, with standard error 0.81% (Redis docs).
- Error: about `1.04 / sqrt(m)`.
- Operations: add, count, and **merge** (take the max of each register) which gives the cardinality of the union. Merging makes HLL ideal for sharded or time-bucketed counts: store one per day, merge to get weekly uniques.
- Duplicates do not change the state, so it is naturally idempotent.
- Limits: it cannot list members, delete, or answer intersection exactly (inclusion-exclusion gives rough results). Variants: HyperLogLog++ (Google, better small-range bias, sparse representation), **Theta sketches** and KMV (support set operations such as intersection and difference), used in Apache DataSketches and BigQuery `APPROX_COUNT_DISTINCT`.

Redis: `PFADD`, `PFCOUNT`, `PFMERGE`. Redis 8 bundles the probabilistic types (Bloom, Cuckoo, Count-Min, Top-K, t-digest) in core; earlier you needed the RedisBloom module.

### Count-Min Sketch

Problem: estimate the **frequency** of each item in a stream (how many times did this IP, hashtag or product appear?) without a counter per item.

Structure: a 2D array of counters with `d` rows and `w` columns, one hash function per row.

- **Add x**: for each row i, increment `table[i][h_i(x)]`.
- **Estimate x**: take the **minimum** over rows of `table[i][h_i(x)]`.

Collisions only inflate counters, so the estimate is **never below the true count** (it overestimates), and the minimum picks the least contaminated row. Guarantee: with `w = ceil(e / epsilon)` and `d = ceil(ln(1 / delta))`, the estimate exceeds the true count by at most `epsilon * N` (N = total count) with probability at least `1 - delta`. Example: epsilon = 0.001, delta = 0.01 gives w = 2719, d = 5, about 13.6k counters regardless of how many distinct items exist.

Best at finding **heavy hitters** (large counts); poor for rare items because the additive error dominates. Variants: conservative update (increment only the minimum cells, lowering error), Count Sketch (signed counters, unbiased estimates).

**Top-K / heavy hitters.** Keep a Count-Min Sketch plus a small min-heap of the current top K items; or use deterministic **Space-Saving** / Misra-Gries algorithms; Redis offers `TOPK` (HeavyKeeper based). Uses: trending hashtags, top talkers in network monitoring, hot keys in a cache or shard, DDoS detection, rate limiting approximations ([[design-typeahead-leaderboard]]).

### Other structures worth naming

| Structure | Question answered | Idea | Typical use |
| --- | --- | --- | --- |
| MinHash / SimHash | How similar are two sets or documents? | Compare minimum hash values (Jaccard similarity); SimHash for near-duplicate text | Dedupe, plagiarism, crawler near-duplicates |
| Locality-sensitive hashing | Find near neighbours | Hash so that similar items collide | Similarity search ([[databases/vector-databases-overview]]) |
| t-digest / DDSketch / HDR histogram | Percentiles (p50, p99) of a stream | Compressed centroids or log-spaced buckets | Latency metrics, mergeable across nodes |
| Reservoir sampling | A uniform random sample of size k from a stream | Replace slot j with probability k/i | Log sampling |
| Skip list (probabilistic structure) | Ordered set | Randomised levels | Redis sorted sets |
| Merkle tree | Do two replicas differ? | Hash tree, exact detection | Anti-entropy ([[replication]]) |

### Comparison

| Structure | Answers | Error type | Memory | Mergeable | Delete |
| --- | --- | --- | --- | --- | --- |
| Bloom filter | Is x in the set? | False positives only | About 10 bits per item at 1% | Yes (bitwise OR, same size) | No (counting variant yes) |
| Cuckoo filter | Is x in the set? | False positives | Similar or smaller at low error | Not simply | Yes |
| HyperLogLog | How many distinct? | Relative error about 1.04 / sqrt(m) | Kilobytes | Yes (max) | No |
| Count-Min Sketch | How often is x? | Overestimates | Fixed, w x d counters | Yes (add) | Limited |
| Top-K | Which are the heavy hitters? | Approximate ranks | Small | Complex | n/a |

## Example

### Bloom filter from scratch (Python)

```python
import math, hashlib

class Bloom:
    def __init__(self, n, p):
        self.m = math.ceil(-n * math.log(p) / (math.log(2) ** 2))
        self.k = max(1, round(self.m / n * math.log(2)))
        self.bits = bytearray((self.m + 7) // 8)

    def _positions(self, item):
        # double hashing: h_i = h1 + i*h2
        d = hashlib.sha256(item.encode()).digest()
        h1, h2 = int.from_bytes(d[:8], "big"), int.from_bytes(d[8:16], "big") | 1
        return [(h1 + i * h2) % self.m for i in range(self.k)]

    def add(self, item):
        for pos in self._positions(item):
            self.bits[pos // 8] |= 1 << (pos % 8)

    def __contains__(self, item):
        return all(self.bits[pos // 8] >> (pos % 8) & 1 for pos in self._positions(item))

bf = Bloom(n=1_000_000, p=0.01)
print(bf.m, bf.k)             # about 9585059 bits (1.2 MB) and 7 hashes
bf.add("user:42")
print("user:42" in bf, "user:43" in bf)   # True, False (False with probability ~99%)
```

### Redis commands for all three

```bash
# Bloom filter (Redis 8 or RedisBloom module)
$ redis-cli BF.RESERVE valid_ids 0.01 1000000
OK
$ redis-cli BF.ADD valid_ids 42
(integer) 1
$ redis-cli BF.EXISTS valid_ids 99
(integer) 0              # definitely not present: skip the database

# HyperLogLog: unique visitors per day, then merge a week
$ redis-cli PFADD uv:2026-12-07 alice bob alice
(integer) 1
$ redis-cli PFCOUNT uv:2026-12-07
(integer) 2
$ redis-cli PFMERGE uv:week uv:2026-12-07 uv:2026-12-08

# Count-Min Sketch with error 0.001 and probability 0.01
$ redis-cli CMS.INITBYPROB hits 0.001 0.01
$ redis-cli CMS.INCRBY hits /home 3 /pricing 1
$ redis-cli CMS.QUERY hits /home
1) (integer) 3
```

### Worked sizing

Cache penetration defence for 50 million valid product IDs at 0.1% false positives: bits per item = 14.4, so 50e6 x 14.4 = 720 Mbit = 90 MB, k = 10 hash functions. One in 1000 invalid IDs still reaches the database, which is acceptable; without the filter, all do.

## Pitfalls

- Reading "probably present" as "present". Always confirm against the source of truth when it matters.
- Under-sizing a Bloom filter: error rises sharply past the planned n. Rebuild or use a scalable filter.
- Deleting from a plain Bloom filter (sets bits other items share). Use counting or cuckoo filters or rebuild periodically.
- Using weak or correlated hash functions, or the same seed for each row; error guarantees assume independence.
- Using Count-Min Sketch for low-frequency items: error is relative to total stream size, so rare keys look inflated.
- Expecting HLL to enumerate items or give exact intersections.
- Forgetting that merged sketches must share parameters (size, seeds, hash).
- Treating a filter as security: Bloom filters can leak membership and attackers can craft false positives.

> **Note:** Interview framing: "Bloom filters have false positives but never false negatives; HyperLogLog is about 12 KB with under 1% error; Count-Min only overestimates." State the direction of the error.

## Revision questions

<details>
<summary>Why can a Bloom filter produce false positives but never false negatives?</summary>

Adding an item sets its k bits and bits are never cleared. Querying an added item finds all k bits set, so it is always reported present. A different item can have all its k bits set by other items, producing a false positive. A zero bit proves absence.

</details>

<details>
<summary>How do you size a Bloom filter for 10 million items at 1% error?</summary>

Bits per item is about 9.6, so m is about 96 million bits (roughly 12 MB), with k about 7 hash functions. The formulas are m = -n ln p / (ln 2)^2 and k = (m/n) ln 2.

</details>

<details>
<summary>How does HyperLogLog estimate distinct counts in so little memory?</summary>

It hashes items, uses the first bits to pick a register and stores the maximum count of leading zeros seen in the rest. A long zero run implies many distinct hashes. The harmonic mean across registers smooths noise. Redis uses up to 12 KB for 0.81% standard error, and registers merge by taking the max.

</details>

<details>
<summary>What is the error behaviour of Count-Min Sketch?</summary>

It never underestimates; collisions only add counts, and taking the minimum across rows limits the overestimate to epsilon times the total count with probability 1 minus delta. It therefore works well for heavy hitters and poorly for rare items.

</details>

<details>
<summary>Your API is hit with requests for non-existent IDs that bypass the cache. How do you protect the database?</summary>

Put a Bloom filter of all valid IDs (updated on insert) in front of the cache. If the filter says not present, return 404 immediately; if probably present, continue to cache then database. Complement with caching of negative results with short TTL and rate limiting.

</details>

<details>
<summary>Cuckoo filter versus Bloom filter?</summary>

A cuckoo filter stores short fingerprints in a cuckoo hash table, so it supports deletion and often uses less space at low error rates, but inserts can fail near capacity and it is harder to merge. A Bloom filter is simpler, supports union by OR, but cannot delete.

</details>

## Related

- [[backend/caching]] for cache penetration and negative caching
- [[design-web-crawler]] for URL seen-sets with Bloom filters
- [[design-typeahead-leaderboard]] for heavy hitters and top-K
- [[back-of-envelope-estimation]] for memory sizing
- [[replication]] for Merkle trees in anti-entropy
- [[databases/cassandra]] for per-SSTable Bloom filters
- [[redis/redis-advanced-structures]] for HyperLogLog, Bloom and Top-K in Redis
- [[search-and-indexing-at-scale]] for filters in index lookups
