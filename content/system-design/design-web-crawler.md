---
title: "Design a web crawler"
summary: "Case study: a distributed crawler that fetches billions of pages politely. URL frontier (priority and politeness queues), robots.txt, URL and content dedupe (Bloom filter, SimHash), crawl traps, DNS, recrawl scheduling, and sharding workers."
parent: case-studies
order: 90
level: advanced
tags: [system-design, crawler, case-study, distributed]
updated: 2026-12-09
sources:
  - https://www.rfc-editor.org/rfc/rfc9309
  - https://nlp.stanford.edu/IR-book/html/htmledition/web-crawling-and-indexes-1.html
  - https://research.google/pubs/detecting-near-duplicates-for-web-crawling/
  - https://commoncrawl.org/
  - https://en.wikipedia.org/wiki/Bloom_filter
---

## TL;DR

A **web crawler** repeatedly takes a URL from a queue, downloads the page, extracts links and content, and adds new URLs back to the queue. At scale the hard parts are the **URL frontier** (what to fetch next, balancing priority and **politeness** per host), **deduplication** of URLs and content, obeying **robots.txt**, avoiding crawler traps, and distributing the work across many workers by hashing hostnames.

## Explained simply

### The problem, before any jargon

A search engine, a price tracker or a web archive needs copies of web pages, and nobody hands it a list of all of them. The only way to find pages is to start from a few known ones, read them, follow their links, and repeat. A program that does this is a **web crawler**.

For ten pages this is a ten-line script. For a billion pages a month (about 385 pages every second, around the clock) three new problems appear. First, you will hammer some websites so hard you knock them over, which is rude and gets you blocked. Second, the web is full of repetition: the same page under many addresses, and copies of the same text on many sites, so you waste most of your effort refetching things. Third, some sites accidentally contain endless pages (a calendar with a "next month" link forever) that can swallow your whole crawler. A crawler design is mostly about these three problems, plus splitting the work over many machines.

### The picture to keep in your head

Imagine a team of librarians copying every book in a huge city.

- They share a to-do list of book addresses. That list is the **URL frontier**: every URL (web address) still waiting to be fetched. It starts with a few **seed URLs**.
- A librarian takes an address, goes there, copies the book (**fetches** the page), and writes down every other address mentioned in it (**link extraction**). New addresses go back onto the to-do list.
- Each building has a front desk with a sign saying which rooms visitors may enter. That sign is **robots.txt**, a file at `/robots.txt` on every website listing what crawlers may and may not fetch. Librarians read it before touching anything else in the building.
- Librarians never send two people into the same building at once, and they wait between visits. That courtesy is **politeness**: a limit of one connection per host (website) and a delay between requests, for example a couple of seconds.
- They keep a quick checklist of addresses already visited so they never go twice. That is **URL deduplication**. Before checking, they write each address in one standard form, because `HTTPS://Example.com:443/a/../b#top` and `https://example.com/b` are the same place. This clean-up is **URL normalization**.
- They notice when two books are nearly identical (a printable version, a mirror site) and keep only one. That is **content deduplication**.
- To work faster, the city is split into districts, and each librarian is responsible for a fixed set of buildings. That is **sharding by host**: each worker machine owns certain websites, so two workers never visit the same site at once.

Where the analogy breaks: real "buildings" can be infinite. A librarian could walk forever through a calendar site, so the team also needs hard limits per site.

### Step by step: a tiny crawl with politeness

Say the politeness delay is 2 seconds per host, and the frontier starts with three URLs on two hosts: `a.com/1`, `a.com/2` and `b.com/1`.

The frontier keeps one small queue per host (a **back queue**) and remembers the earliest time each host may be visited again. A worker always picks the host whose time has come.

| Time (s) | Host allowed now | Fetched | Links found | Action |
| --- | --- | --- | --- | --- |
| 0 | a.com, b.com | `a.com/1` | `a.com/3`, `b.com/1` | `a.com/3` is new: add. `b.com/1` already seen: skip. a.com next allowed at 2 |
| 0 | b.com | `b.com/1` | `c.com/1`, `a.com/1#top` | `c.com/1` new: add, new host. `a.com/1#top` normalizes to `a.com/1`, already seen: skip. b.com next at 2 |
| 0 | c.com | `c.com/1` | `c.com/cal?m=2027-01` | New: add. c.com next at 2 |
| 0 | none | (wait) | | a.com, b.com and c.com all wait until 2 |
| 2 | a.com, c.com | `a.com/2` | none | a.com next at 4 |
| 2 | c.com | `c.com/cal?m=2027-01` | `c.com/cal?m=2027-02` | Calendar link! Add, but count pages for this path pattern |
| 4 | a.com, c.com | `a.com/3` ... | | |

Notice three things. The crawler never hit one host twice within 2 seconds. Two of the four discovered links were thrown away by the seen check. And the calendar has started producing a new month every visit; without a per-host or per-pattern page limit it would never stop. That is a **crawler trap**.

### Why the frontier has two layers

A plain first-in first-out queue fails twice: it treats a junk page and a homepage as equally important, and if one site's links fill the queue, every worker hammers that site. So the classic design splits it:

- **Front queues** sort URLs by **priority**: how important the page is, how often it changes, how deep it sits.
- **Back queues** hold one queue per host, with a "next allowed fetch time" kept in a min-heap (a structure that always gives you the smallest value first). This enforces politeness.

### Remembering billions of URLs cheaply

An exact list of 50 billion URLs at about 100 bytes each is about 5 TB. A **Bloom filter** is a compact bit array that answers "definitely not seen" or "probably seen". With about 10 bits per URL it is wrong about 1% of the time, which shrinks the same set to about 60 GB. Being wrong here only means skipping a page we never actually fetched, which a crawler can live with.

For near-duplicate pages, a **SimHash** turns a page's words into a 64-bit fingerprint where similar pages get similar fingerprints. If two fingerprints differ in 3 bits or fewer, treat the pages as duplicates.

### Keeping pages fresh

Pages change at different speeds. The crawler learns each page's change rate from past visits and comes back accordingly: a news homepage every few minutes, a product page daily, an old article rarely. On a revisit it sends a **conditional request** ("only send it if it changed since this date"), and an unchanged page costs almost nothing.

### How you will use this

- In a system design interview, start with the estimate (1 billion pages a month is about 385 per second), then draw: frontier, fetchers, DNS cache, robots.txt cache, parser, dedupe checks, content storage.
- Always mention politeness and robots.txt early; interviewers treat it as a must.
- When asked how to scale, answer "shard by hostname", which keeps politeness state on one machine.
- When asked about memory, answer "Bloom filter for seen URLs, SimHash for near-duplicate content".
- When asked about failure, answer "persist the frontier, lease fetch tasks with a timeout, refetching is harmless".
- If you ever write a scraper yourself: identify your bot in the User-Agent, read robots.txt, and back off on 429 and 503 responses.

## Core idea

### Step 1: Requirements

**Functional**

- Start from seed URLs; discover pages by following links.
- Download HTML (and optionally images, PDFs); store raw content for downstream indexing (see [[search-and-indexing-at-scale]]).
- Re-crawl pages to keep them fresh.
- Extract text, links and metadata.

**Non-functional**

- Scalable: billions of pages.
- **Polite**: never overload a site; obey robots.txt and crawl-delay hints.
- Robust: survive malformed HTML, slow servers, infinite spaces, spam.
- Extensible: new content types and processors plug in.
- Efficient: avoid fetching duplicates.

Use cases: search engine index, price monitoring, archiving (Internet Archive, Common Crawl), ML training data, link or SEO analysis.

### Step 2: Estimates (illustrative)

Goal: 1 billion pages per month. Average page 500 KB including a few resources, but assume HTML only about 100 KB.

| Quantity | Calculation | Result |
| --- | --- | --- |
| Fetch rate | 1B / (30 x 86,400 s) | about 385 pages per second average; design for about 1,000 per second peak |
| Download bandwidth | 385 x 100 KB | about 38 MB/s (about 300 Mbit/s) |
| Storage per month | 1B x 100 KB | about 100 TB raw, about 30 TB compressed |
| URLs seen | assume 5 links per page, many duplicates | tens of billions; each URL about 100 bytes means several TB |
| Workers | 1,000 pages/s, each fetch about 1 s with I/O wait | about 1,000 concurrent fetches; with async I/O 20 machines x 50 connections |

The crawler is network and storage bound, not CPU bound. The URL "seen" set is the memory challenge, which motivates a Bloom filter.

### Step 3: Components

```mermaid
flowchart LR
  S["Seed URLs"] --> F["URL frontier"]
  F --> W["Fetcher workers"]
  W --> DNS["DNS resolver cache"]
  W --> RB["robots.txt cache"]
  W --> I(("Internet"))
  W --> P["Parser"]
  P --> CD{"Content seen? SimHash"}
  CD -->|"new"| ST[("Content store: object storage")]
  P --> E["Link extractor"]
  E --> N["Normalize URLs"]
  N --> UD{"URL seen? Bloom filter plus DB"}
  UD -->|"new"| F
```

### Step 4: The URL frontier

The **frontier** is the data structure holding URLs still to crawl. A naive FIFO queue fails for two reasons: it ignores importance, and it would hammer one site whose links fill the queue. The Mercator design (used in many crawlers) splits the frontier into two layers.

```mermaid
flowchart TD
  In["New URLs"] --> Pri["Prioritizer: score each URL"]
  Pri --> F1["Front queue: high priority"]
  Pri --> F2["Front queue: medium"]
  Pri --> F3["Front queue: low"]
  F1 --> Sel["Biased selector"]
  F2 --> Sel
  F3 --> Sel
  Sel --> Map["Host to back-queue router"]
  Map --> B1["Back queue: host A"]
  Map --> B2["Back queue: host B"]
  Map --> B3["Back queue: host C"]
  B1 --> H["Heap by next allowed fetch time"]
  B2 --> H
  B3 --> H
  H --> Wk["Worker threads"]
```

- **Front queues (priority)**: URLs are scored by PageRank-like importance, site quality, expected change rate, depth, freshness need. A selector picks from high-priority queues more often.
- **Back queues (politeness)**: one queue per host, so all URLs for a host are serialized. Each back queue has a **next-allowed-fetch time** (last fetch time plus a delay, for example 1 to 10 seconds or `Crawl-delay`, or proportional to the previous fetch duration, such as 10 times). A min-heap on that time tells a worker which host may be fetched now. One worker is bound to a set of hosts, so only one connection to a host at a time.
- **Persistence**: the frontier is too large for memory. Keep hot heads in memory and the bulk on disk or in a store like Kafka, RocksDB or a database, with batched reads/writes.

### Step 5: Crawl strategy: BFS vs DFS vs best-first

| Strategy | Description | Pros | Cons |
| --- | --- | --- | --- |
| Breadth-first (BFS) | FIFO by depth | Finds important shallow pages early, simple | Poor locality across hosts if not combined with back queues |
| Depth-first (DFS) | Follow links deeply | Little memory | Falls into traps and deep irrelevant paths; rarely used |
| Best-first / priority | Pop highest score | Good coverage of valuable pages | Needs a scoring model |
| Focused crawler | Only follow pages likely relevant to a topic | Saves resources | Needs a classifier |

Production crawlers use BFS-flavored best-first with politeness back queues.

### Step 6: Politeness and robots.txt

**robots.txt** (standardized in RFC 9309) is a file at `/robots.txt` on each host listing allow/disallow rules per user-agent. Rules:

- Fetch and **cache** it per host (for example for 24 hours, honoring HTTP cache headers); do this before fetching any other URL from that host.
- Match the most specific `User-agent` group; longest matching path rule wins; `Allow` and `Disallow` use prefix matching with `*` and `$` wildcards.
- If robots.txt returns 4xx (not found), treat everything as allowed; if 5xx or unreachable, assume disallow for a while (RFC 9309 says to treat as complete disallow when unreachable).
- `Crawl-delay` is not part of the RFC and Google ignores it, but some crawlers honor it. `Sitemap:` lines list URLs worth fetching.
- Also respect `<meta name="robots">` and `X-Robots-Tag` for indexing decisions, and `rel="nofollow"` hints.

Other politeness: identify yourself with a descriptive `User-Agent` including a contact URL, limit concurrency per host, back off on 429 and 503 (exponential backoff, honor `Retry-After`), crawl big sites during off-peak hours, and limit total bytes per host.

### Step 7: Fetching

- **Async I/O** workers (asyncio, Go goroutines, Netty) hold thousands of concurrent connections cheaply.
- **DNS** lookups are slow (tens to hundreds of ms) and can be a bottleneck; run a local caching resolver and cache results per host with TTL.
- Set timeouts (connect about 5 s, total about 30 s), maximum body size (for example 10 MB), follow limited redirects (about 5) and record the redirect chain.
- Reuse HTTP keep-alive connections per host; use HTTP/2 where supported; send conditional requests (`If-Modified-Since`, `If-None-Match`) on recrawl to save bandwidth (304 Not Modified).
- **JavaScript-rendered pages**: a plain HTTP fetch sees an empty shell. Options: headless browser rendering (Chromium via Playwright) for a subset of sites; much more expensive (about 10 to 100 times CPU), so use it selectively or rely on server-rendered snapshots.

### Step 8: Deduplication, URL level

The web is full of duplicate links. Before enqueueing a URL, **normalize** it:

- Lowercase scheme and host, remove default ports (`:80`, `:443`), remove fragments (`#section`), resolve `.` and `..`, decode unneeded percent-escapes, sort query parameters, strip tracking parameters (`utm_*`, `fbclid`, session ids), add or remove trailing slash consistently.
- Honor `<link rel="canonical">`.

Then check "have I seen this URL?" Storing 50 billion URLs at 100 bytes is 5 TB; an exact check needs a distributed store. A **Bloom filter** (see [[probabilistic-data-structures]]) answers "definitely not seen" or "probably seen" using about 10 bits per element for a 1% false positive rate (50 billion URLs is about 60 GB, sharded across machines). A false positive means we skip a never-crawled URL, which is acceptable for a crawler. Some designs store 64-bit URL fingerprints (hash) in a sorted on-disk file or in RocksDB for exactness: 50B x 8 B = 400 GB.

### Step 9: Deduplication, content level

Different URLs often serve identical or near-identical content (mirrors, print views, session ids).

| Technique | How | Detects | Notes |
| --- | --- | --- | --- |
| Exact hash (MD5, SHA-256) of body | Compare digests | Identical pages | Misses changed timestamps or ads |
| **SimHash** | Hash features (shingles or words) into a 64-bit fingerprint where similar docs have close Hamming distance | Near duplicates | Used by Google at web scale; treat as dup if Hamming distance is 3 bits or less |
| **MinHash + LSH** | Sample min-hash values of shingle sets, bucket via locality-sensitive hashing | Near duplicates by Jaccard similarity | Good for large clusters |
| Boilerplate removal first | Strip navigation, ads before hashing | Improves all of the above | Libraries like trafilatura, readability |

### Step 10: Crawler traps and spam

- **Infinite spaces**: calendars with "next month" links forever, session ids in URLs, relative-link loops (`/a/b/a/b/...`), endless query-parameter combinations.
- Defenses: maximum URL length (about 2,000 chars) and depth, maximum pages per host or per path pattern, detect repeating path segments, cap query-parameter variants, content-hash dedupe, and a per-host crawl budget so a trap cannot consume everything.
- **Spam and honeypots**: low-quality link farms; use quality scoring, and hidden links designed to catch bots; do not follow `display:none` link patterns blindly.
- Handle bad data: broken HTML (use a lenient parser), unknown encodings, extremely large files, zip bombs.

### Step 11: Distribution

Partition the URL space **by host** (hash of hostname modulo workers, or consistent hashing, see [[consistent-hashing]]). This keeps politeness state, robots.txt cache and the per-host back queue on exactly one worker, so no cross-worker coordination is needed for rate limits. Links to another worker's hosts are forwarded via a message queue (Kafka topic partitioned by host hash). Dedupe state is also sharded by URL or host hash.

Handle skew: a mega-host (Wikipedia, a shop with 100 million URLs) would overload one worker; allow splitting such hosts into sub-partitions while still enforcing a global per-host rate through a shared token bucket (see [[design-rate-limiter]]).

Worker failure: the frontier is persisted, fetch tasks are leased with a timeout (like an SQS visibility timeout) and re-queued if not acknowledged. Fetching is idempotent, so a duplicate fetch only wastes bandwidth.

### Step 12: Freshness and recrawl

Pages change at different rates. Estimate each page's change frequency from history (compare content hashes over time, use `Last-Modified`, `ETag`, sitemaps `lastmod`) and schedule the next visit adaptively: news homepages every few minutes, product pages daily, archived articles rarely. A common approach is the Poisson change model, giving each page a recrawl interval proportional to its estimated change rate and importance, bounded by a budget. Recrawl uses conditional GET so unchanged pages cost almost nothing.

### Step 13: Data model and storage

| Store | Content | Technology |
| --- | --- | --- |
| Frontier | URLs, priority, host, next fetch time, attempts | Kafka plus RocksDB, or a sharded DB like Cassandra |
| URL metadata | URL fingerprint, last crawl, ETag, content hash, status | Wide-column store (Bigtable, Cassandra, HBase) keyed by reversed hostname plus path |
| Content | Compressed raw HTML | Object storage (S3), WARC files, see [[storage-blob-and-file]] |
| Link graph | from_url to to_url edges | Distributed graph or columnar files for PageRank |
| robots.txt cache | host to rules, expiry | Redis or in-memory per worker |

Row key trick: store URLs with the hostname reversed (`com.example.www/path`) so pages of one site are contiguous, which helps scans and per-host operations.

### Step 14: Trade-offs

- **Freshness vs coverage**: a fixed budget of fetches must be split between discovering new pages and refreshing old ones.
- **Politeness vs throughput**: more parallel hosts, not more connections per host.
- **Exact vs probabilistic dedupe**: Bloom filter cuts memory 10x at the cost of rarely skipping a new URL.
- **Rendering JS**: better content, much higher cost.

## Example

### Example 1: Frontier with politeness (Python, single-process sketch)

```python
import heapq, time
from collections import defaultdict, deque
from urllib.parse import urlsplit

DELAY = 2.0                                   # seconds between hits to the same host
queues = defaultdict(deque)                   # host -> URLs (back queues)
ready = []                                    # min-heap of (next_allowed_time, host)
known_hosts = set()

def add(url):
    host = urlsplit(url).netloc
    queues[host].append(url)
    if host not in known_hosts:
        known_hosts.add(host)
        heapq.heappush(ready, (time.time(), host))

def next_url():
    while ready:
        t, host = ready[0]
        if t > time.time():
            return None                       # nothing polite to fetch yet
        heapq.heappop(ready)
        if queues[host]:
            url = queues[host].popleft()
            heapq.heappush(ready, (time.time() + DELAY, host))   # schedule the next allowed fetch
            return url
        known_hosts.discard(host)
    return None
```

Complexity: add is O(log H) for new hosts and O(1) otherwise; next_url is O(log H), where H is the number of active hosts.

### Example 2: URL normalization and a Bloom filter (TypeScript)

```ts
import { createHash } from "node:crypto";

const TRACKING = /^(utm_|fbclid|gclid|sessionid)/i;

export function normalize(raw: string, base?: string): string {
  const u = new URL(raw, base);                  // resolves relative links
  u.hash = "";                                   // drop fragment
  u.hostname = u.hostname.toLowerCase();
  if ((u.protocol === "http:" && u.port === "80") || (u.protocol === "https:" && u.port === "443")) u.port = "";
  const kept = [...u.searchParams].filter(([k]) => !TRACKING.test(k)).sort(([a], [b]) => a.localeCompare(b));
  u.search = new URLSearchParams(kept).toString();
  return u.toString();
}

class Bloom {
  private bits: Uint8Array;
  constructor(private m = 1 << 24, private k = 7) { this.bits = new Uint8Array(m >> 3); }
  private idx(s: string, i: number): number {      // double hashing from one digest
    const d = createHash("sha1").update(s).digest();
    return (d.readUInt32BE(0) + i * d.readUInt32BE(4)) % this.m;
  }
  add(s: string) { for (let i = 0; i < this.k; i++) { const j = this.idx(s, i); this.bits[j >> 3] |= 1 << (j & 7); } }
  has(s: string) { for (let i = 0; i < this.k; i++) { const j = this.idx(s, i); if (!(this.bits[j >> 3] & (1 << (j & 7)))) return false; } return true; }
}

const seen = new Bloom();
const u = normalize("HTTPS://Example.com:443/a/../b?utm_source=x&q=1#top");
console.log(u);                  // https://example.com/b?q=1
console.log(seen.has(u));        // false (definitely not seen)
seen.add(u);
console.log(seen.has(u));        // true
```

### Example 3: robots.txt evaluation

```
User-agent: *
Disallow: /private/
Allow: /private/public-report.html
Crawl-delay: 5
Sitemap: https://example.com/sitemap.xml
```

For the user-agent `MyBot`, `/private/data.html` is blocked, `/private/public-report.html` is allowed (the longer Allow rule is more specific), and `/blog/` is allowed. Python's `urllib.robotparser.RobotFileParser` implements a basic version.

## Pitfalls

- A single global FIFO queue: it ignores priority and floods one host, getting your IPs banned.
- Skipping the robots.txt fetch or caching it forever; stale rules or ignoring Disallow is both rude and legally risky.
- Not normalizing URLs, which multiplies the same page under hundreds of query-string variants.
- No trap protection: a calendar or session-id loop can swallow the entire crawl budget.
- Doing DNS lookups synchronously per URL without caching; DNS becomes the bottleneck.
- Sharding by URL instead of host, which scatters a host across workers and makes politeness hard to enforce.
- Using an exact in-memory set for billions of URLs and running out of RAM; use a Bloom filter or sharded fingerprint store.
- Treating a 200 response as valid content without checking content type, size and encoding.

> **Note:** Legal and ethical considerations matter: respect robots.txt, terms of service, copyright and personal data rules. Identify your crawler honestly, and provide a way for site owners to contact you and opt out.

## Revision questions

<details>
<summary>What is a URL frontier and why not just use a FIFO queue?</summary>

The frontier is the set of URLs waiting to be crawled. A FIFO ignores page importance and would send bursts of requests to a single host. A Mercator-style frontier has priority front queues and per-host back queues with a min-heap on next-allowed-fetch time, giving prioritization and politeness.

</details>

<details>
<summary>How do you make a crawler polite?</summary>

Fetch and cache robots.txt and obey it, serialize requests per host with a delay (or Crawl-delay or a multiple of the last response time), cap concurrent connections per host, back off on 429/503 and honor Retry-After, identify with a clear User-Agent, and crawl large sites at off-peak hours.

</details>

<details>
<summary>How would you detect that a URL has been seen among 50 billion URLs?</summary>

Normalize the URL, then check a sharded Bloom filter (about 10 bits per URL for 1% false positives) with a persistent fingerprint store as the exact check or fallback. A false positive only means a rare page is skipped.

</details>

<details>
<summary>How do you detect duplicate or near-duplicate content?</summary>

Exact duplicates via a hash of the body. Near duplicates via SimHash (64-bit fingerprint, small Hamming distance means similar) or MinHash with LSH, ideally after removing boilerplate.

</details>

<details>
<summary>How do you distribute the crawl across machines?</summary>

Partition by hostname hash so each host's politeness state, robots cache and back queue live on one worker, forward discovered links to the owning worker via a partitioned queue, and use leases with timeouts to re-queue work from failed workers. Split mega-hosts and rate-limit them with a shared token bucket.

</details>

<details>
<summary>How do you decide when to recrawl a page?</summary>

Estimate each page's change rate from past content hashes and headers, combine with its importance, schedule adaptively under a global budget, and use conditional requests so unchanged pages cost little.

</details>

## Related

- [[consistent-hashing]] for assigning hosts to workers
- [[probabilistic-data-structures]] for Bloom filters and SimHash ideas
- [[design-rate-limiter]] for per-host token buckets
- [[search-and-indexing-at-scale]] for what consumes crawled content
- [[storage-blob-and-file]] for storing raw pages
- [[backend/message-queues]] for the work queues between stages
- [[backend/http-fundamentals]] for conditional requests and caching headers
- [[back-of-envelope-estimation]] for sizing
