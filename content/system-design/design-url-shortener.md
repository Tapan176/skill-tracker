---
title: "Design a URL shortener"
summary: "A full system design of a bit.ly style service: requirements, estimates, base62 encoding, five ID generation strategies, 301 vs 302 redirects, caching, sharding, analytics and abuse handling."
parent: case-studies
order: 10
level: intermediate
tags: [system-design, case-study, caching, id-generation]
updated: 2026-12-09
sources:
  - https://www.rfc-editor.org/rfc/rfc9110.html#name-redirection-3xx
  - https://github.com/donnemartin/system-design-primer
  - https://redis.io/docs/latest/commands/incrby/
  - https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/TTL.html
---

## TL;DR

A URL shortener maps a short **code** (`sho.rt/aZ3k9Qx`) to a long URL and redirects visitors. It is extremely **read-heavy** (about 100 reads per write), so the design is: a key-value store sharded by code, a cache in front, and a careful **ID generation** scheme that produces unique, hard-to-guess 7-character base62 codes without a central bottleneck. Choose **302** if you need analytics on every click, **301** if you want to offload traffic to browser caches.

## Explained simply

### The problem, before any jargon

A URL shortener turns a long link like `https://example.com/blog/2026/12/how-we-scaled-our-checkout?utm_source=newsletter` into something like `sho.rt/aZ3k9Qx`. When anyone opens the short link, the service looks up the long one and tells the browser to go there (an HTTP **redirect**). Building a toy version takes an afternoon. Designing one that handles billions of links and huge traffic spikes is a classic system design interview, because it touches nearly every core idea: estimating load, choosing storage, generating unique IDs, caching and analytics.

### The picture to keep in your head

A URL shortener is a giant **coat check**.

- You hand over a long coat (the long URL) and get a small numbered ticket (the **short code**).
- Later anyone can bring that ticket back and the attendant finds the coat instantly (the **redirect**).
- The hard parts are the same as in a real cloakroom: never give two people the same ticket number (**uniqueness**), make tickets that strangers cannot guess to grab other people's coats (**unpredictable codes**), and keep the line moving when a celebrity's coat is requested 100,000 times a second (**caching** the hottest tickets at the front desk).

### Step by step: what happens on each request

**Creating a link** (rare, about 1 for every 100 clicks):

1. The client sends `POST /links` with the long URL.
2. The service gets a new unique number, for example 125, from its ID scheme (explained below).
3. It converts that number into a short string using **base62** (the 62 characters `0-9`, `a-z`, `A-Z`), the way you would convert a number into another base. Seven base62 characters give 62^7, about 3.5 trillion, possible codes.
4. It stores the pair `code -> long URL` in a key-value store and returns the short link.

**Following a link** (the hot path, very frequent):

1. A browser requests `GET /aZ3k9Qx`.
2. The service checks a cache (for example Redis). Popular links are almost always there.
3. On a cache miss it reads the key-value store, then puts the answer in the cache for next time.
4. It replies with status **302** (or 301) and a `Location` header holding the long URL. The browser follows it.
5. It fires off a click event to a queue for analytics, *without* waiting for it, so the redirect stays fast.

```mermaid
sequenceDiagram
  participant B as Browser
  participant S as Shortener
  participant C as Cache
  participant D as Store
  B->>S: GET /aZ3k9Qx
  S->>C: lookup code
  C-->>S: miss
  S->>D: read code
  D-->>S: long URL
  S->>C: save for next time
  S-->>B: 302 Location long URL
```

### The one genuinely hard decision: making the code

You need codes that are short, never collide and ideally cannot be guessed. The main ways, in plain words:

- **Hash the long URL** and keep the first 7 characters. Simple, but two different URLs can end up with the same 7 characters, so you still need a check-and-retry.
- **Pick 7 random characters** and insert only if that code is not taken yet. Unguessable and simple; collisions are rare while the space is mostly empty.
- **Count upward** (1, 2, 3...) and convert to base62. Never collides, but codes are sequential, so anyone can walk through all your links, and one counter becomes a bottleneck.
- **Give each server its own block of numbers** (server A gets 1 to 1,000,000, server B the next million) so servers do not coordinate on every request, then **scramble** each number with a reversible secret shuffle before encoding. This keeps "never collides" and adds "looks random". It is the usual interview answer.

### 301 or 302, in one sentence each

A **301** says "this moved permanently", so browsers remember it and stop asking you: cheaper, but you lose click counts and can never change or disable the link. A **302** says "temporary", so every click comes back to you: more load, but accurate analytics and editable links. Most shorteners pick 302 because analytics and control are the product.

### Why the numbers drive the design

With about 100 reads for every write, almost all the effort goes into making reads cheap: a cache in front, the store split (**sharded**) by code so each lookup touches one machine, and replicas for availability. Writes are few enough that the ID scheme only has to be correct and reasonably fast. When you face a new design question, do the same: estimate the read and write rates first, and let them tell you where the complexity belongs.

## Core idea

### Requirements

**Functional**
- Create a short URL from a long URL; optionally a custom alias and an expiry date.
- Redirect a short URL to the original long URL.
- (Optional) Click analytics: count, referrer, country, device.
- (Optional) Delete or deactivate a link.

**Non-functional**
- **Availability** first: a dead redirect breaks every page that embeds the link. Target 99.99%.
- **Low latency** redirects: p99 under 100 ms.
- Short codes must be **unique** and hard to enumerate.
- Scales to billions of links; durable (a link must never vanish).

Out of scope: user accounts UI, link previews, QR codes.

### Estimates (illustrative assumptions)

| Quantity | Assumption | Result |
| --- | --- | --- |
| New URLs | 100 million per month | about 40 writes per second average (100M / 2.6M seconds), peak maybe 5x = 200 |
| Read:write ratio | 100:1 | about 4,000 redirects per second average, peak 20,000 |
| Retention | 5 years | 100M x 60 months = 6 billion records |
| Record size | short code 7 B + long URL ~200 B + metadata ~100 B = ~500 B | 6B x 500 B = about 3 TB |
| Code space | 62^7 | about 3.5 trillion codes, ample for 6 billion (0.17% used) |
| Cache | 20% of daily reads are hot (80/20 rule) | 4,000 x 86,400 = 345M reads/day; 20% = 69M keys x 500 B = about 35 GB: fits in a small Redis cluster |

62^6 is 56.8 billion (enough for 6 billion but only 10x headroom), 62^7 is 3.5 trillion. Seven characters is the common choice.

### API

```
POST /api/v1/urls
  body: { "long_url": "https://...", "custom_alias": "my-link"?, "expires_at": "2027-01-01T00:00:00Z"? }
  201:  { "short_url": "https://sho.rt/aZ3k9Qx", "code": "aZ3k9Qx" }
  409:  alias taken      400: invalid URL      429: rate limited

GET /{code}
  301/302 Location: <long_url>      404: unknown      410: expired or disabled

DELETE /api/v1/urls/{code}         (auth required)
GET    /api/v1/urls/{code}/stats   (auth required)
```

Authenticate creators with an API key, and apply a per-key rate limit (see [[design-rate-limiter]]).

### Data model

Access patterns are simple: lookup by code (hot path) and insert. No joins, so a **key-value or wide-column store** fits well and shards cleanly.

```mermaid
erDiagram
  URL {
    string code PK
    string long_url
    string owner_id
    datetime created_at
    datetime expires_at
    boolean active
  }
  CLICK {
    string code FK
    datetime ts
    string country
    string referrer
    string user_agent_class
  }
  URL ||--o{ CLICK : "receives"
```

`URL` lives in a sharded store (DynamoDB, Cassandra, or PostgreSQL with hash partitioning by `code`). `CLICK` is high-volume append-only data and goes through a log to an analytics store, not the same database.

### High-level design

```mermaid
flowchart LR
  U["Client"] --> LB["Load balancer"]
  LB --> W["Write service"]
  LB --> R["Redirect service"]
  W --> IDG["ID allocator"]
  W --> DB[("URL store sharded by code")]
  R --> C[("Redis cache")]
  C -.miss.-> DB
  R --> K["Kafka click events"]
  K --> A[("Analytics store")]
```

The **redirect service** is stateless and horizontally scalable. It checks Redis, falls back to the store on a miss, and fires a click event asynchronously (never block the redirect on analytics).

### Deep dive 1: generating the short code

This is the interesting part. Options:

| Strategy | How it works | Pros | Cons |
| --- | --- | --- | --- |
| **Hash and truncate** | MD5/SHA-256 of long URL, take first 7 base62 chars | Stateless; same URL gives same code (natural dedupe) | Collisions after truncation: need check-and-retry; the same URL by two users shares a code |
| **Random code** | Generate 7 random base62 chars, insert with unique constraint, retry on conflict | Unguessable, no coordination | Collision probability grows with fill; each insert needs a conditional write |
| **Global counter + base62** | A single incrementing counter (Redis `INCR`, DB sequence) encoded to base62 | No collisions, short codes | Sequential, so enumerable; single point of contention |
| **Range allocation** | Each app server leases a block of IDs (for example 1,000,000) from a coordinator (ZooKeeper, etcd, a DB row) and hands them out locally | No collisions, fast, tolerates coordinator downtime for a while | Gaps after crashes (harmless); still sequential unless scrambled |
| **Snowflake-style 64-bit IDs** | Timestamp + machine ID + sequence, then base62 | No coordinator on hot path, time-sortable | 64 bits is about 11 base62 characters, longer than 7 (see [[unique-id-generation]]) |

A practical answer: **range allocation plus a reversible scramble**. Allocate counter blocks to servers, then pass the integer through a bijective permutation (a few rounds of Feistel/XOR with a secret, or multiply by a large odd number modulo 62^7) before base62 encoding, so codes look random and cannot be enumerated, yet remain collision-free. If custom aliases exist, store them in the same table and reject conflicts with a conditional insert.

Random codes with a conditional insert are the simplest to explain; with 6 billion of 3.5 trillion codes used, the collision chance per insert is about 0.17%, so retry is rare.

### Deep dive 2: 301 vs 302 (and 307/308)

| Status | Meaning | Browser caching | Effect on the shortener |
| --- | --- | --- | --- |
| **301 Moved Permanently** | The mapping is permanent | Browsers and proxies may cache it indefinitely | Fewer requests reach you (cheaper), but you lose click counts for repeat visitors and cannot change the target |
| **302 Found** | Temporary redirect | Not cached by default | Every click hits you: accurate analytics, editable and expirable links, more load |
| **307 Temporary Redirect** | Like 302 but guarantees method and body are preserved | Not cached | Rarely needed for GET links |
| **308 Permanent Redirect** | Like 301 with method preserved | Cached | Same trade-off as 301 |

Most commercial shorteners use **302** (or 301 with `Cache-Control: max-age=...` short) because analytics and the ability to change or kill a link are the product. Use 301 for static internal vanity links where load matters.

### Deep dive 3: caching and the hot path

- **Cache-aside** in Redis: `GET code` then on miss read the store and `SET code long_url EX 86400`. Hit ratio above 90% is realistic given skew (see [[backend/caching]]).
- **Negative caching**: cache "not found" for a short TTL (30 to 60 s) so scanners hammering random codes do not reach the database. A **Bloom filter** of existing codes in front of the cache gives a cheap "definitely not present" (see [[probabilistic-data-structures]]).
- **Viral links** are hot keys: a single code may get 100,000 reads per second. Replicate hot keys across cache nodes or add an in-process cache with a 5 to 30 s TTL in each redirect server.
- **CDN**: for 301s or cacheable 302s (`Cache-Control: max-age=60`), an edge cache absorbs the head of the distribution (see [[cdn-and-edge]]).

### Deep dive 4: storage and sharding

Shard by `hash(code)` (consistent hashing; see [[consistent-hashing]]) so lookups hit exactly one shard and load spreads evenly. Replicate each shard 3 times. DynamoDB with `code` as the partition key and the **TTL** feature for expiry needs no manual sharding. Expired links are deleted lazily on read plus a background sweeper; never rely only on a cron scan of 6 billion rows.

### Deep dive 5: analytics

Do not write a click row synchronously. The redirect service publishes `{code, ts, ip_country, referrer, ua}` to Kafka; a stream job aggregates counts per code per minute into a columnar store (ClickHouse, Druid, BigQuery) and a counter table for "total clicks". At 4,000 clicks per second this is trivial for Kafka. Approximate unique-visitor counts can use **HyperLogLog**.

### Abuse and safety

Shorteners are favourites for phishing. Check destinations against a safe-browsing list at creation and periodically afterwards, rate-limit creation per IP and key, block redirect loops (a short URL pointing to a short URL on your domain), and support takedown by flipping `active` and purging the cache key.

## Example

### Base62 encode/decode and a scrambled counter

```python
ALPHABET = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz"
BASE = 62
SPACE = BASE ** 7             # 3,521,614,606,208 possible 7-char codes
MULT = 2_654_435_761          # odd, and coprime to 62 (62 = 2 * 31), so multiplication is a bijection mod 62^7
assert MULT % 2 == 1 and MULT % 31 != 0

def encode(n: int) -> str:
    out = []
    while n:
        n, r = divmod(n, BASE)
        out.append(ALPHABET[r])
    return "".join(reversed(out)).rjust(7, "0")

def decode(s: str) -> int:
    n = 0
    for ch in s:
        n = n * BASE + ALPHABET.index(ch)
    return n

def code_for(counter: int) -> str:
    return encode((counter * MULT) % SPACE)   # scrambles sequential ids; still collision-free

print(code_for(1), code_for(2), code_for(3))   # look unrelated, e.g. '0jGy4vD' style strings
```

A multiplication by a number coprime to the modulus is a **bijection**, so distinct counters never collide. For stronger unguessability use a keyed Feistel permutation; multiplication alone is only obfuscation.

```ts
const ALPHABET = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";

function encode(n: bigint): string {
  let out = "";
  while (n > 0n) {
    out = ALPHABET[Number(n % 62n)] + out;
    n /= 62n;
  }
  return out.padStart(7, "0");
}

console.log(encode(125n)); // "0000021" (125 = 2*62 + 1, padded to 7 chars)
```

### Range allocation with Redis

```bash
# Coordinator: each app server leases 1,000,000 ids at startup and whenever its block runs low
redis-cli INCRBY url:id_block 1000000
# (integer) 3000000   -> this server owns ids 2,000,001 .. 3,000,000
```

The server then hands out ids from memory. If it crashes, the unused part of its block is simply skipped. Coordinator load is one call per million links.

### Redirect handler (TypeScript, cache-aside)

```ts
import { createClient } from "redis";
const redis = createClient({ url: process.env.REDIS_URL });

app.get("/:code", async (req, res) => {
  const { code } = req.params;
  let url = await redis.get(`u:${code}`);
  if (url === "") return res.sendStatus(404);          // negative cache hit
  if (!url) {
    const row = await db.findByCode(code);              // sharded store lookup
    if (!row || !row.active || (row.expiresAt && row.expiresAt < new Date())) {
      await redis.set(`u:${code}`, "", { EX: 60 });     // cache the miss for 60 s
      return res.sendStatus(row ? 410 : 404);
    }
    url = row.longUrl;
    await redis.set(`u:${code}`, url, { EX: 86400 });
  }
  publishClick({ code, ts: Date.now(), ua: req.get("user-agent") }); // fire and forget
  res.redirect(302, url);
});
```

## Pitfalls

- **Sequential codes that leak volume.** `1, 2, 3` in base62 lets competitors read your growth and scrape every link. Scramble or randomize.
- **Hash truncation without collision handling.** Two long URLs may map to the same 7 characters; always do a conditional insert and retry with a salt.
- **Single global counter.** One Redis or database sequence becomes the write bottleneck and a SPOF; use range allocation and have the coordinator replicated.
- **Synchronous analytics.** Writing a click row inside the redirect request adds latency and couples availability of redirects to the analytics store.
- **Using 301 and then wanting analytics or edits.** Browsers cache it; you cannot recall it. Decide up front.
- **No expiry or deactivation path.** Links to malware need instant takedown; remember to purge cache and CDN.
- **Open redirect and loop abuse.** Validate scheme (http/https only), length, and block your own domain as a target.
- **Hot-key meltdown.** One viral link overwhelms one cache shard; add local caching and key replication.

> **Note:** Custom aliases share the namespace with generated codes. Reserve a prefix or length for generated codes (for example exactly 7 chars) so a user alias cannot collide with a future generated one.

## Revision questions

<details>
<summary>How many characters do you need for 6 billion URLs with base62, and why?</summary>

62^6 is about 56.8 billion and 62^7 about 3.5 trillion. Six characters would work with about 10x headroom, but seven gives a very sparse space (under 0.2% used), which keeps random-code collisions rare and makes enumeration impractical.

</details>

<details>
<summary>Compare hashing, random codes, counters and range allocation for generating short codes.</summary>

Hash-and-truncate is stateless but needs collision checks; random codes are unguessable but need a conditional insert and retries; a global counter has no collisions but is sequential and a bottleneck; range allocation gives each server a leased block so generation is local and collision-free, and a bijective scramble hides the sequence.

</details>

<details>
<summary>301 or 302 for the redirect?</summary>

301 is permanent and cacheable by browsers, reducing load but losing analytics and the ability to change the target. 302 is not cached by default, so every click reaches you: accurate click counts, editable and expirable links. Commercial shorteners usually choose 302 because analytics is the product.

</details>

<details>
<summary>How do you handle a link that suddenly receives 100,000 requests per second?</summary>

Serve from cache, not the database. Add a short-TTL in-process cache in each redirect server, replicate the hot key across cache nodes (or suffix it and read randomly), and let a CDN cache the redirect for a few seconds. The database sees at most one request per TTL per node.

</details>

<details>
<summary>How do you prevent attackers from scanning the whole short-code space?</summary>

Make codes non-sequential (random or permuted), rate-limit redirects and lookups per IP, cache negative results so misses do not hit the database, put a Bloom filter in front, and monitor for high 404 ratios to block abusers.

</details>

<details>
<summary>How would the design change to support 100 times the write rate?</summary>

Writes are the cheap side. Move to larger allocated ID blocks, batch inserts, shard the store further, and queue analytics. The coordinator stays out of the hot path. The real risk shifts to storage growth and abuse detection, not the redirect path.

</details>

## Related

- [[unique-id-generation]] for Snowflake, UUIDv7 and ticket servers
- [[backend/caching]] and [[backend/rate-limiting]] for the supporting techniques
- [[consistent-hashing]] and [[sharding-partitioning]] for splitting the store
- [[design-rate-limiter]] for limiting link creation
- [[cdn-and-edge]] for caching redirects at the edge
- [[probabilistic-data-structures]] for Bloom filters and HyperLogLog
- [[case-studies]] for the framework used on this page
