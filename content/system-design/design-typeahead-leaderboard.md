---
title: "Design typeahead search and a leaderboard"
summary: "Two classic ranking problems: autocomplete suggestions (trie with cached top-k, offline aggregation, sampling, sharding) and real-time leaderboards (Redis sorted sets, time windows, around-me queries, sharded counters, approximate top-k)."
parent: case-studies
order: 110
level: intermediate
tags: [system-design, typeahead, leaderboard, redis, case-study]
updated: 2026-12-09
sources:
  - https://redis.io/docs/latest/develop/data-types/sorted-sets/
  - https://redis.io/docs/latest/commands/zrange/
  - https://en.wikipedia.org/wiki/Trie
  - https://en.wikipedia.org/wiki/Count%E2%80%93min_sketch
  - https://www.cs.ucsb.edu/sites/default/files/documents/2005-23.pdf
---

## TL;DR

Both systems answer "give me the top K of something, fast". **Typeahead** returns the best few completions for a prefix in under about 100 ms: precompute the top-K suggestions per prefix (a trie with cached top-K, or a prefix-keyed key-value store), updated from query logs offline. A **leaderboard** ranks players by score: a Redis sorted set gives O(log N) updates and rank lookups; when one structure is too hot or big, shard by score range or user, and use approximate counters for very high write rates.

## Explained simply

### The problem, before any jargon

Both systems in this topic answer the same kind of question: "out of a huge pile of things, give me the best few, right now".

**Typeahead** (autocomplete) is the list of suggestions that appears under a search box while you type. You type "ho" and see "how to tie a tie". The catch is speed. People type several characters a second, so a fresh answer is needed for every keystroke, and anything slower than about 100 ms feels laggy. Searching hundreds of millions of past queries for every keystroke is far too slow.

A **leaderboard** ranks players by score: the top 100, and "you are number 48,213". The catch here is that scores change all the time and every player wants to know their own position. A plain database can list the top 100 quickly, but "what is my rank?" means counting everyone above you, which touches millions of rows on every request.

The shared trick: do the expensive sorting work ahead of time, or keep the data in a structure that stays sorted as it changes, so each request is a quick lookup.

### The picture to keep in your head

For typeahead, picture a **cheat sheet** with one page per prefix (a **prefix** is the start of a word: "h", "ho", "how"). On the "ho" page someone has already written the five most popular searches that start with "ho". When you type, the server just turns to that page and reads it out. Overnight (or every hour), a clerk recounts the search log and rewrites the pages.

- The book of pages is a **trie** (prefix tree): a tree where each step down adds one character, so the node you reach after "h", "o" represents the prefix "ho".
- The list written on each page is the **cached top-K**: the K best queries below that node (K is a small number like 5).
- The clerk's recount is the **offline build**: a background job reads the search logs, counts queries, builds a new tree, and swaps it in.

For the leaderboard, picture a **queue of players standing in score order** where a newcomer can find their spot by repeatedly jumping to the middle of the remaining stretch, instead of walking past everyone. That self-ordering queue is a **Redis sorted set**: an in-memory structure that keeps members ordered by a number, so adding a score and asking for a rank each take about log N steps (around 27 steps for 100 million players), not N.

### Step by step: building and querying a tiny trie

Take the four queries from the topic's example, with their counts: "how to tie a tie" (90), "how to cook rice" (70), "hotel deals" (55), "house prices" (40). Use K = 5.

1. Insert "how to tie a tie". Walk down `h`, `ho`, `how`, ... creating nodes. Every node on the path adds (90, "how to tie a tie") to its top list.
2. Insert "how to cook rice". It shares `h`, `ho`, `how`, `how `, `how t`, `how to`, `how to ` with the first query, so those nodes now hold both entries, sorted by count.
3. Insert "hotel deals". It shares only `h` and `ho`, then branches to `hot`.
4. Insert "house prices". It shares `h` and `ho`, then branches to `hou`.

Now the cached lists look like this:

| Node | Cached top list (highest first) |
| --- | --- |
| `h` | tie a tie 90, cook rice 70, hotel 55, house 40 |
| `ho` | tie a tie 90, cook rice 70, hotel 55, house 40 |
| `how` | tie a tie 90, cook rice 70 |
| `hot` | hotel 55 |
| `hou` | house 40 |

5. The user types "ho". The server walks two steps (`h`, then `o`) and returns the stored list. It never looks below that node. The work depends only on the length of what was typed, not on how many queries exist.
6. The user types "w". Two keystrokes later the server walks three steps to `how` and returns two suggestions.

Without the cached lists, step 5 would have to visit every node under "ho" to find the best ones. For a one-letter prefix like "a", that is a big chunk of the whole tree.

### Step by step: a five-player leaderboard

Scores: Ana 1500, Ben 1200, Cai 1800, Dev 900, Eli 1350. They go into a sorted set called `board` with `ZADD`.

1. Sorted high to low, the set is: Cai 1800, Ana 1500, Eli 1350, Ben 1200, Dev 900.
2. `ZRANGE board 0 2 REV` returns the top 3: Cai, Ana, Eli.
3. `ZREVRANK board Ben` returns 3. Ranks count from 0 at the top, so Ben is 4th.
4. Ben finishes a game worth 400 points: `ZINCRBY board 400 Ben`. His score becomes 1600 and the set moves him automatically.
5. `ZREVRANK board Ben` now returns 1: he is 2nd, behind Cai.
6. "Around me" for Ben with one neighbour either side: take his rank (1) and ask for positions 0 to 2. Result: Cai, Ben, Ana.

Each of these is a single quick command. No step scans the whole list.

### When one machine is not enough

Both systems eventually outgrow a single server, and they split differently.

- **Typeahead** splits the trie by the first one or two letters, with a lookup table so busy letters like "s" do not overload one machine. Each piece is copied to several servers for read capacity. Popular prefixes are also cached by the browser and the CDN (servers near the user that keep copies of responses), and the browser waits about 150 ms after the last keystroke before asking (**debounce**).
- **A leaderboard** can split players by a hash of their id. Then the global top 3 is found by asking each piece for its own top 3 and merging, and your rank is the sum of "how many players beat this score" from every piece. Or it can split by score band (0 to 999, 1000 to 4999, ...), so your rank is your position in your band plus the size of every higher band.

Two related tools show up in the topic. A **sharded counter** spreads one very busy number (like a viral post's likes) over several keys and adds them up on read. A **Count-Min Sketch** is a small grid of counters that gives approximate counts for a firehose of items (trending hashtags) using fixed memory, at the cost of sometimes overestimating.

### How to spot it

- The question is "top K by some score" and must be answered on every request: precompute or keep it sorted.
- Results may be a bit stale but must be fast (suggestions): build offline, swap in, serve from memory.
- Scores change constantly and users need their own position (games, contests): a sorted set.
- One key gets thousands of writes a second: shard the counter.
- Too many distinct items to count exactly (trends over a stream): approximate structures like Count-Min Sketch.

## Core idea

## Part 1: Typeahead (autocomplete)

### Requirements

- As the user types a prefix, show up to 5 to 10 suggestions ranked by popularity (and optionally personalization, freshness, location).
- Latency: p99 under about 100 ms end to end (users type fast; stale responses are discarded).
- Suggestions come from historical search queries; trending terms appear within minutes to hours.
- Highly available; slightly stale results are fine (eventual consistency).
- Filter offensive or illegal suggestions.

### Estimates (illustrative)

500 million searches per day, with an average query of 20 characters and one suggestion request per keystroke (but the client waits 100 to 200 ms after typing stops, "debounce", and cancels older requests). Suppose about 5 requests per search: 2.5 billion requests per day, about 29,000 per second average, 60,000 per second peak. Distinct queries: say 100 million unique strings x 30 bytes = 3 GB raw; the prefix tree overhead makes it tens of GB. That fits in the memory of a few servers or a cache cluster, which means serving can be entirely from memory.

### API

```
GET /v1/suggest?q=how%20to&limit=5&lang=en&loc=IN
-> { "suggestions": ["how to tie a tie", "how to screenshot on mac", ...] }
```

Responses are small (under 1 KB) and cacheable: set `Cache-Control: public, max-age=3600` and let the CDN and browser cache popular prefixes. See [[cdn-and-edge]].

### Data structure options

#### Trie

A **trie** (prefix tree) stores strings character by character; each node is a prefix. Walking `h`, `ho`, `how` reaches the node for "how" in O(L) steps where L is the prefix length. Plain trie, to find the top 5 under a prefix, you would have to traverse the entire subtree (expensive for short prefixes like "a").

**Optimization: cache the top-K at every node.** Each node stores the K best (query, score) pairs of its subtree. Lookup becomes O(L): walk down and return the cached list. Cost: memory (K entries per node) and update work (when a query's count changes, update top-K lists along its path, O(L x K)).

```mermaid
flowchart TD
  R["root"] --> h["h"]
  h --> ho["ho"]
  ho --> how["how: top5 cached"]
  how --> hot["how t"]
  ho --> hom["hom: top5 cached"]
  R --> a["a"]
```

#### Other structures

| Structure | How it works | Pros | Cons |
| --- | --- | --- | --- |
| Trie with cached top-K | As above | Fastest lookup, simple | Memory heavy; rebuild needed |
| Prefix to top-K in key-value store | Precompute `prefix -> [top-K]` for every prefix up to length ~20; store in Redis or Cassandra | Trivial serving, easy to shard and cache, no tree in memory | Many keys (one per prefix); updates by batch job |
| Ternary search tree | Trie variant with BST at each node | Less memory than array-based trie | Slower |
| Radix tree / compressed trie / DAWG | Merge single-child chains or shared suffixes | Much smaller | Harder updates |
| Inverted index (Elasticsearch completion suggester, FST) | Finite-state transducer in memory | Rich features (fuzzy, filters) | Operational weight |
| Sorted array + binary search | Sort all queries; binary search prefix range, then pick top K by score | Simple, compact | Range scan can be large for short prefixes; needs top-K structure like RMQ |

For most interviews the answer is "trie with top-K per node, built offline, served from memory, with the trie sharded by prefix".

### High-level design

```mermaid
flowchart LR
  U["User keystrokes"] --> CDN["CDN and browser cache"]
  CDN --> GW["API gateway"]
  GW --> TS["Suggestion service"]
  TS --> TC[("Trie cache: Redis or in-memory")]
  U2["Search requests"] --> LOG[("Query log: Kafka")]
  LOG --> AGG["Aggregator: Spark or Flink"]
  AGG --> DB[("Query frequency store")]
  DB --> B["Trie builder: periodic"]
  B --> TC
```

Two paths:

1. **Read path (online)**: user prefix to suggestion service to in-memory trie or Redis lookup to top-K. Latency budget: network plus microseconds of lookup.
2. **Write path (offline)**: every search is logged to Kafka; a stream or batch job aggregates counts per query over windows (for example hourly with exponential decay for recency); a builder produces a new trie or prefix table from the top N queries and swaps it in atomically (blue/green index swap). Real-time trending can be a second smaller "fresh" index merged at query time.

### Deep dives

- **Sampling**: do not log every search; sample 1 in 100 for frequency estimation, since popular queries dominate anyway.
- **Scoring**: `score = frequency_decayed + recency_boost + personalization`. Use time decay (for example count x 0.5^(age/half-life)) to let trending queries rise.
- **Sharding**: split the trie by first one or two characters (a to f on shard 1, ...), but letters are unevenly distributed (many queries start with "s" or "c"). Use a mapping table built from query statistics, or consistent hashing of the first 2 to 3 characters. Replicate each shard for read throughput. See [[sharding-partitioning]].
- **Typos and fuzzy**: edit-distance automata or n-gram index on top; keep as a separate layer.
- **Personalization**: merge global top-K with the user's recent history from a small per-user store.
- **Filtering**: blocklist applied at build time and again at serve time.
- **Client-side**: debounce (wait about 150 ms), cancel in-flight requests, cache previous prefixes locally ("how t" results can filter "how" results), and preconnect.
- **Updating the trie**: avoid in-place updates under load; build a new immutable trie and swap a pointer, which makes reads lock-free.

## Part 2: Leaderboard

### Requirements

- Update a player's score when they finish a game.
- Show the top N (say 100) globally and per time window (daily, weekly, all-time).
- Show a player's own rank and the neighbors around them ("around me").
- Show rank among friends.
- Scale: 100 million players, 10,000 score updates per second, rank queries in under 50 ms.

### Why a database `ORDER BY` fails

`SELECT ... ORDER BY score DESC LIMIT 100` is fine with an index, but "what is my rank?" needs `SELECT COUNT(*) WHERE score > mine`, which is O(N) or an index range scan that touches millions of rows; at high update rates the index churns.

### Redis sorted set

A Redis **sorted set** (ZSET) stores unique members with a numeric score, ordered by score, implemented as a skip list plus hash table. All main operations are O(log N). Redis 7.x and Valkey 8 behave the same here.

| Need | Command | Complexity |
| --- | --- | --- |
| Set or add score | `ZADD board 1500 player:7` | O(log N) |
| Increment | `ZINCRBY board 25 player:7` | O(log N) |
| Top 10 | `ZRANGE board 0 9 REV WITHSCORES` (or legacy `ZREVRANGE`) | O(log N + 10) |
| My rank (0-based, highest first) | `ZREVRANK board player:7` | O(log N) |
| My score | `ZSCORE board player:7` | O(1) |
| Around me (rank r, 5 either side) | `ZRANGE board r-5 r+5 REV` | O(log N + 11) |
| Count in score range | `ZCOUNT board 1000 2000` | O(log N) |
| Combine boards | `ZUNIONSTORE`, `ZINTERSTORE` | O(N) |

Memory: about 100 million members x roughly 70 to 100 bytes is 7 to 10 GB, which fits a single big node, so a replicated primary is feasible for one global board. Persistence: Redis is the serving layer; keep the **source of truth** (scores, game results) in a durable DB and be able to rebuild the ZSET from it (see [[redis/redis-data-structures]] and [[redis/redis-persistence]]).

Leaderboard flavors:

| Type | Implementation |
| --- | --- |
| Global all-time | One ZSET `lb:alltime` |
| Daily / weekly / monthly | A ZSET per window `lb:2026-12-08`, `lb:2026-W50`, with `EXPIRE` after the window ends; roll over by key name |
| Per region / game mode / league | One ZSET per segment |
| Friends | Fetch the friends' ids, `ZMSCORE board f1 f2 ...` (Redis 6.2+), sort in the app; or maintain `ZINTERSTORE` with a friends set (costly, cache briefly) |
| Around me | `ZREVRANK` then `ZRANGE ... REV` window |
| Tie-breaking | Encode the score as `score * 1e6 + (1e6 - timestamp_part)` or use a composite float so earlier achievers rank higher; ZSET ties break lexicographically by member |
| Percentile | rank / total with `ZCARD` |

### Scaling beyond one node

When one ZSET is too large or too hot, there are two sharding schemes.

```mermaid
flowchart LR
  subgraph "Shard by user id"
    P1["Shard 1: users hash 0"] --> M["Merge top K from all shards"]
    P2["Shard 2: users hash 1"] --> M
    P3["Shard 3: users hash 2"] --> M
  end
  subgraph "Shard by score range"
    S1["Shard A: 0 to 999"]
    S2["Shard B: 1000 to 4999"]
    S3["Shard C: 5000 and up"]
  end
```

| Scheme | Top-K | My rank | Drawbacks |
| --- | --- | --- | --- |
| Hash by user id | Scatter-gather: each shard returns its top K, merge (K x S items) | Needs counts above my score on every shard: sum of `ZCOUNT shard (myscore +inf` | Rank is O(S) calls; fine with few shards |
| Range by score | Read the highest-score shard first, then the next until K filled | Rank = my position in my shard + sum of sizes of all higher shards (`ZCARD`) | Hot shards when scores bunch up; moving players between shards when scores change |

For huge boards (hundreds of millions to billions), exact rank for everyone is rarely needed: return exact rank for the top few thousand and an **approximate percentile** for others, using bucketed score histograms (count of players per score bucket) so `rank = sum(counts of higher buckets) + estimate within bucket`.

### Sharded counters (write hot spots)

A single counter (for example "total votes", or a viral post's like count) incremented thousands of times per second becomes a hot key. A **sharded counter** splits it into M sub-counters; each write increments a random one; reads sum them.

```python
import random, redis
r = redis.Redis()
M = 16

def incr(key, n=1):
    r.incrby(f"{key}:{random.randrange(M)}", n)      # spread writes over M keys

def total(key):
    vals = r.mget([f"{key}:{i}" for i in range(M)])  # one round trip
    return sum(int(v or 0) for v in vals)
```

Write throughput scales about M times; reads cost M lookups (cache the sum for a second). Other options: batch increments in memory and flush periodically (write coalescing), or write to a log and aggregate with a stream processor.

### Approximate top-K for firehose streams

When counting items in a stream (trending hashtags, hot queries) with huge cardinality, exact counts per item cost too much memory. Use:

- **Count-Min Sketch**: a small 2D array of counters with several hash functions; increment one counter per row; the estimate is the minimum across rows (overestimates, never underestimates).
- **Space-Saving / Misra-Gries heavy hitters**: keep only K counters; when a new item appears and the table is full, replace the minimum-count item.
- Combine: a Count-Min Sketch for counts plus a min-heap of size K for the current top-K. See [[probabilistic-data-structures]].

This is also how typeahead's trending component can be computed on a stream with bounded memory.

## Example

### Example 1: Trie with top-K per node (Python)

```python
import heapq

class Node:
    __slots__ = ("kids", "top")
    def __init__(self):
        self.kids = {}
        self.top = []            # list of (count, query), kept to size K

class Typeahead:
    def __init__(self, k=5):
        self.root, self.k = Node(), k

    def insert(self, query: str, count: int):
        node = self.root
        for ch in query:
            node = node.kids.setdefault(ch, Node())
            self._offer(node, query, count)       # update cached top-K along the path

    def _offer(self, node, query, count):
        node.top = [(c, q) for c, q in node.top if q != query]   # drop an older entry for the same query
        node.top.append((count, query))
        node.top = heapq.nlargest(self.k, node.top)

    def suggest(self, prefix: str):
        node = self.root
        for ch in prefix:
            node = node.kids.get(ch)
            if node is None:
                return []
        return [q for _, q in sorted(node.top, reverse=True)]

t = Typeahead()
for q, c in [("how to tie a tie", 90), ("how to cook rice", 70), ("house prices", 40), ("hotel deals", 55)]:
    t.insert(q, c)
print(t.suggest("ho"))    # ['how to tie a tie', 'how to cook rice', 'hotel deals', 'house prices']
print(t.suggest("how"))   # ['how to tie a tie', 'how to cook rice']
```

Lookup: O(L). Insert: O(L x K log K). Memory: O(total characters x K) in the worst case; compress with radix trees in production.

### Example 2: Leaderboard with Redis (TypeScript, ioredis)

```ts
import Redis from "ioredis";
const r = new Redis(process.env.REDIS_URL!);

const board = (day: string) => `lb:daily:${day}`;

export async function addScore(day: string, player: string, delta: number) {
  const key = board(day);
  const score = await r.zincrby(key, delta, player);   // O(log N)
  await r.expire(key, 60 * 60 * 24 * 8);               // keep 8 days, then it vanishes
  return Number(score);
}

export async function top(day: string, n = 10) {
  // ZRANGE ... REV WITHSCORES returns [member, score, member, score, ...]
  const raw = await r.zrange(board(day), 0, n - 1, "REV", "WITHSCORES");
  const out: { player: string; score: number }[] = [];
  for (let i = 0; i < raw.length; i += 2) out.push({ player: raw[i], score: Number(raw[i + 1]) });
  return out;
}

export async function aroundMe(day: string, player: string, span = 5) {
  const rank = await r.zrevrank(board(day), player);   // 0-based, null if absent
  if (rank === null) return [];
  const lo = Math.max(0, rank - span);
  return r.zrange(board(day), lo, rank + span, "REV", "WITHSCORES");
}
```

Each call is O(log N) plus the number of returned items.

### Example 3: Merging top-K across shards

Three hash shards return their local top 3 for the same board: shard 1 `[900, 850, 700]`, shard 2 `[950, 600, 590]`, shard 3 `[880, 870, 500]`. Merging 9 candidates and taking the top 3 gives `[950, 900, 880]`. Correctness: the global top K must be within the union of each shard's top K, so asking each shard for K is sufficient. Cost: O(S x K log(S x K)) for S shards.

## Pitfalls

- Computing top-K by scanning the subtree at query time; cache or precompute it.
- Updating the live trie on every search; it causes lock contention and ranking churn. Rebuild in batches and swap.
- Logging every keystroke at full rate without sampling, wasting storage.
- Not debouncing or cancelling requests on the client, which multiplies server load several times.
- Showing offensive or private suggestions; filter at build and serve time and honor takedown requests.
- Storing the leaderboard only in Redis with no durable source, so a failover or flush loses scores.
- Sharding the leaderboard by user id and then naively computing rank from one shard.
- A single hot counter or hot ZSET key for a viral event; shard the counter or replicate for reads.
- Ties: forgetting a deterministic tie-breaker makes ranks flip between calls.

> **Note:** Typeahead tolerates staleness (refresh hourly) but not latency; leaderboards usually want near-real-time scores. Pick the consistency model from that requirement.

## Revision questions

<details>
<summary>How do you serve autocomplete suggestions in under 100 ms at tens of thousands of requests per second?</summary>

Precompute top-K suggestions per prefix, store them in memory (trie with cached top-K or a prefix-keyed key-value store), shard by prefix with replicas, cache popular prefixes at the CDN and client, and debounce and cancel requests on the client. The online path does only an O(prefix length) lookup.

</details>

<details>
<summary>How do trending queries get into the suggestions?</summary>

Queries are logged to Kafka, aggregated by a stream or batch job with time decay, and a new trie or prefix table is built and swapped in periodically. A small real-time "fresh" index can be merged at query time for minute-level trends.

</details>

<details>
<summary>Why is a Redis sorted set a good fit for a leaderboard, and what are its limits?</summary>

Add, increment, rank and range queries are O(log N). Limits are single-node memory and throughput, and the need for a durable source of truth. Beyond that, shard by user id (scatter-gather top-K, summed counts for rank) or by score range.

</details>

<details>
<summary>How do you compute a player's rank when the leaderboard is sharded?</summary>

By user-id sharding, sum over every shard the count of members with a higher score (`ZCOUNT` on each) and add one. By score-range sharding, add the sizes of all higher-range shards to the player's position within their own shard. For huge boards, use histogram buckets for an approximate percentile.

</details>

<details>
<summary>A counter receives 50,000 increments per second on one key. How do you scale it?</summary>

Use a sharded counter: split into M sub-counters, increment a random one, and sum on read (with a short cache). Alternatives are in-memory batching, or logging increments and aggregating asynchronously.

</details>

<details>
<summary>How would you find the top trending hashtags over a stream with billions of distinct items?</summary>

Use a Count-Min Sketch for approximate counts plus a small heap of the current top K, or a Space-Saving heavy-hitters algorithm, within a sliding or decayed time window. Memory is bounded and counts only overestimate.

</details>

## Related

- [[redis/redis-data-structures]] for sorted sets and skip lists
- [[redis/redis-use-cases]] for leaderboards and counters in practice
- [[probabilistic-data-structures]] for Count-Min Sketch and Bloom filters
- [[sharding-partitioning]] for splitting by key or range
- [[search-and-indexing-at-scale]] for full search beyond prefix completion
- [[cdn-and-edge]] for caching suggestion responses
- [[dsa/tries]] for the trie data structure
- [[backend/caching]] for cache layers
