---
title: "Bitmaps, HyperLogLog, geospatial and JSON"
summary: "Space-efficient and specialised Redis types: bitmaps and bitfields, HyperLogLog cardinality estimates, GEO radius search, and JSON documents, plus where Redis Stack and Redis 8 modules fit."
parent: redis-data-structures
order: 10
level: intermediate
tags: [redis, bitmap, hyperloglog, geo, json]
updated: 2026-12-09
sources:
  - https://redis.io/docs/latest/develop/data-types/bitmaps/
  - https://redis.io/docs/latest/develop/data-types/probabilistic/hyperloglogs/
  - https://redis.io/docs/latest/develop/data-types/geospatial/
  - https://redis.io/docs/latest/develop/data-types/json/
  - https://algo.inria.fr/flajolet/Publications/FlFuGaMe07.pdf
---

## TL;DR

Beyond the five core types, Redis offers **bitmaps** (one bit per id, great for flags and daily-active tracking), **HyperLogLog** (count distinct items in 12 KB with about 0.81% error), **GEO** commands (store coordinates and search by radius or box) and **JSON** (nested documents with path queries). The first three are built into every Redis and Valkey; JSON and other modules ship in Redis Stack and are part of Redis 8's core distribution.

## Explained simply

### The problem, before any jargon

Some questions an app asks all day are simple but expensive to answer the obvious way. "Which of our 10 million users logged in today?" "How many *different* people visited the home page this week?" "Which stores are within 5 km of me?" "Change one field inside this customer's saved settings."

The obvious answers are a list of every user id, a set of every visitor, a loop over every store, and reading the whole settings blob, editing it and writing it back. They work, but memory grows with every user, every query scans everything, and two clients editing the same blob can overwrite each other. Redis has four specialised tools that make these questions cheap: **bitmaps**, **HyperLogLog**, **GEO** commands and the **JSON** type.

### The picture to keep in your head

Think of a building's front desk with four gadgets.

- **Bitmap: a long panel of light switches**, one per user number. Switch 1042 on means "user 1042 logged in today". Each switch is a single **bit** (0 or 1), so a panel for 10 million users is 10,000,000 ÷ 8 = 1,250,000 bytes, about 1.2 MB. Redis does not have a special bitmap type: it is an ordinary string value whose bits you flip one at a time with `SETBIT` and count with `BITCOUNT`. `BITOP AND` lays two panels on top of each other and keeps only switches lit on both.
- **HyperLogLog: a tally that estimates head counts.** Imagine counting the different people entering a stadium without a guest list. Each person gets a random ticket number, and you only write down the rarest-looking pattern you have seen (say, the longest run of leading zeros). Seeing a very rare pattern means many people must have come through. Redis keeps 16,384 of these little notes and combines them, so a **HyperLogLog** (HLL) estimates **cardinality** (the number of distinct items) using at most about **12 KB**, with a typical error of **0.81%**, whether you add a thousand items or a billion. The price: you can never ask *who* came, only roughly *how many*.
- **GEO: a map folded into a single number line.** Each place's longitude and latitude are turned into one number, a **geohash**, chosen so that places close on the map usually get close numbers. Those numbers are stored as scores in a **sorted set** (Redis's ordered list), so "what is near here?" becomes "which scores are near this score?", which sorted sets answer quickly.
- **JSON: a filing cabinet with editable lines.** A JSON document is stored as a tree, not as one long string, so you can change one field by its **path** (like `$.total`, where `$` means "the root of the document") without rewriting the rest.

Where the light-switch picture breaks: the panel always extends up to the highest switch you used. Flip switch number 4 billion on an empty key and Redis allocates about 512 MB, even though only one switch is lit. Bitmaps suit **dense** ids (roughly sequential numbers starting near zero).

### Step by step: who was active on both days?

This follows the bitmap example in this topic. One key per day; the user id is the bit position (the **offset**).

1. `SETBIT dau:2026-12-07 1001 1` and `SETBIT dau:2026-12-07 1002 1`: users 1001 and 1002 were active on 7 December.
2. `SETBIT dau:2026-12-08 1002 1` and `SETBIT dau:2026-12-08 1003 1`: users 1002 and 1003 on 8 December. Each command returns `0`, the switch's previous value.
3. Where do these bits live? Bit 1002 is in byte 1002 ÷ 8 = 125 (whole-number division), position 1002 − 125 × 8 = 2 inside that byte. Bit offsets count from 0, so reaching byte 125 means the string is 126 bytes long.
4. `BITCOUNT dau:2026-12-08` returns **2**: two users active that day.
5. `BITOP AND active:both dau:2026-12-07 dau:2026-12-08` compares the two panels switch by switch and keeps only those lit on both. It returns **126**, the length in bytes of the result.
6. `BITCOUNT active:both` returns **1**: only user 1002.

| User | 7 Dec | 8 Dec | AND |
| --- | --- | --- | --- |
| 1001 | 1 | 0 | 0 |
| 1002 | 1 | 1 | 1 |
| 1003 | 0 | 1 | 0 |

For "active all seven days", AND seven daily keys. For "active on any day this week", use OR.

### Step by step: unique visitors without storing them

1. `PFADD uv:home:2026-12-08 u1 u2 u3 u2`: four additions, but `u2` twice. The HLL updates its notes for each, and a repeat changes nothing because the same item always produces the same hash.
2. `PFCOUNT uv:home:2026-12-08` returns **3**.
3. `PFADD uv:home:2026-12-07 u3 u4` for the previous day.
4. `PFCOUNT` on both keys together returns **4** (u1, u2, u3, u4): `u3` visited on both days but is counted once. Redis merges the notes on the fly, so weekly uniques need no extra storage.

At this tiny size the answers are exact. With millions of visitors, expect them to be off by about 0.81% on average, which is fine for a dashboard and wrong for billing.

### Finding nearby places

`GEOADD stores 13.361389 38.115556 "palermo"` adds a store. Note the order: **longitude first, then latitude**, the reverse of how most people say coordinates. `GEODIST stores palermo catania km` returns about 166 km. `GEOSEARCH stores FROMLONLAT 15 37 BYRADIUS 100 km ASC WITHDIST` lists stores within 100 km of a point, nearest first, with distances. Latitudes beyond about ±85.05 degrees are rejected because of the map projection used. For polygons or routing, use a real geographic database such as PostGIS.

### JSON and where it comes from

`JSON.NUMINCRBY cart:42 $.total 5` adds 5 to one number inside a cart document atomically, so two clients cannot overwrite each other's change. The JSON type began as a separate add-on (a **module**), was bundled in Redis Stack, and has been part of the core Redis distribution since **Redis 8** (May 2025). Bitmaps, HyperLogLog and GEO are built into every Redis and Valkey; JSON on Valkey is a separate module, so check your engine or managed service.

### How to spot it

- A yes/no fact per user per day, with numeric ids: a bitmap.
- "How many unique ..." where an estimate is acceptable: HyperLogLog.
- "Nearest drivers, stores or venues within a radius": GEO.
- Documents where you update one field at a time: the JSON type.
- "Is this item probably in the set?" or "roughly how often?": the related probabilistic types (Bloom filter, count-min sketch) in Redis 8 and Redis Stack.

## Core idea

### Bitmaps and bitfields

A **bitmap** is not a separate type: it is a normal string treated as an array of bits. Bit offset `0` is the most significant bit of the first byte. Because a string can be up to 512 MB, a bitmap can address up to 2^32 (about 4.29 billion) bits.

| Command | Purpose | Complexity |
| --- | --- | --- |
| `SETBIT key offset 0\|1` | Set a bit (returns the old value) | O(1) |
| `GETBIT key offset` | Read a bit | O(1) |
| `BITCOUNT key [start end [BYTE\|BIT]]` | Count set bits (`BIT` unit since 7.0) | O(N) |
| `BITPOS key bit [start end]` | First bit equal to 0 or 1 | O(N) |
| `BITOP AND\|OR\|XOR\|NOT dest k1 [k2...]` | Combine bitmaps | O(N) |
| `BITFIELD key GET\|SET\|INCRBY type offset ...` | Read/write packed integers of arbitrary width | O(1) per op |

Use the user id as the bit offset and you get a flag per user at **1 bit each**: 10 million users cost about 1.2 MB. Examples:

- **Daily active users:** key `dau:2026-12-08`, `SETBIT dau:2026-12-08 <userId> 1`. `BITCOUNT` gives the total; `BITOP AND` across seven daily keys gives users active all seven days.
- **Feature flags, bloom-like presence sets, permissions.**

Caveat: setting a high offset on an empty key allocates the whole string up to that offset (setting bit 4 billion allocates ~512 MB). Bitmaps are efficient when ids are **dense** (roughly sequential integers). With sparse ids, use a set or a Roaring-bitmap-based solution.

**BITFIELD** treats a string as an array of fixed-width integers, for example `u8` (unsigned 8-bit) or `i16`, with overflow control (`WRAP`, `SAT`, `FAIL`). It lets you pack many small counters in one key, for instance 16-bit counters per sensor.

### HyperLogLog

Counting distinct items exactly (unique visitors) requires remembering every item: a set with 100 million ids costs gigabytes. A **HyperLogLog** (HLL) is a **probabilistic data structure** that estimates **cardinality** (the number of distinct elements) using a fixed amount of memory.

Idea in one paragraph: hash each item to a uniformly random bit string. If you have seen a hash that begins with k zeros, you have probably seen about 2^k distinct items (rare patterns imply many samples). HLL splits hashes into many buckets (Redis uses 16,384 registers) and keeps the longest run of leading zeros per bucket, then averages with a correction formula. Memory is therefore constant.

Redis facts:

- Maximum size is about **12 KB** per key (a compact sparse encoding is used while the HLL is small).
- Standard error is **0.81%**.
- Commands: `PFADD key item...`, `PFCOUNT key [key...]` (union count if multiple), `PFMERGE dest src...`. The prefix `PF` honours Philippe Flajolet.
- Adding is O(1); `PFCOUNT` on one key is O(1) amortised; merges are O(registers).
- Once added, an item cannot be listed or removed; you only get the count.

Typical use: unique visitors per page per day. Keep one HLL per day and `PFCOUNT` across 7 keys to get weekly uniques, deduplicated, with no extra storage.

### Geospatial indexes

The **GEO** commands store longitude/latitude pairs and answer proximity queries. Internally a geo index is a **sorted set** whose score is a 52-bit **geohash** (a Z-order encoding of the coordinates), so all sorted-set commands work too (`ZREM` removes a place).

| Command | Purpose | Complexity |
| --- | --- | --- |
| `GEOADD key [NX\|XX] lon lat member ...` | Add places | O(log N) each |
| `GEOPOS`, `GEOHASH` | Read coordinates / geohash string | O(1) each |
| `GEODIST key m1 m2 [M\|KM\|MI\|FT]` | Distance between two members | O(1) |
| `GEOSEARCH key FROMMEMBER m \| FROMLONLAT lon lat BYRADIUS r unit \| BYBOX w h unit [ASC\|DESC] [COUNT n] [WITHDIST]` | Search (Redis 6.2+) | O(N+log M) |
| `GEOSEARCHSTORE` | Same, store results | O(N+log M) |

`GEORADIUS` and `GEORADIUSBYMEMBER` are deprecated in favour of `GEOSEARCH`. Valid latitudes are about -85.05 to 85.05 degrees because of the projection used. Note the argument order: **longitude first**, then latitude, which is the reverse of what most people write.

GEO suits "find nearby drivers/stores" at moderate scale. For complex geometry (polygons, routing) use PostGIS or a dedicated engine.

### JSON documents

The **JSON** data type stores nested documents natively and lets you read or update parts by **path** without rewriting the whole value, unlike a string holding serialised JSON. It originated as the **RedisJSON** module and was bundled in **Redis Stack**; **Redis 8** (May 2025) merged JSON and other modules into the core Redis distribution. Valkey has its own, separate JSON module (valkey-json), so confirm availability on your engine and managed service.

| Command | Purpose |
| --- | --- |
| `JSON.SET key $ '{...}'` | Create or replace (path `$` is the root, JSONPath syntax) |
| `JSON.GET key $.field` | Read part of a document |
| `JSON.NUMINCRBY key $.count 1` | Atomic numeric update inside the doc |
| `JSON.ARRAPPEND key $.tags '"new"'` | Append to a nested array |
| `JSON.DEL key $.field` | Remove part |

JSON documents can be indexed and queried with the Redis Query Engine (`FT.CREATE ... ON JSON`, `FT.SEARCH`), giving secondary indexes, full-text and vector search. That is a different subsystem with its own memory cost, so treat it as a separate topic.

### Redis Stack, Redis 8 and the probabilistic family

Modules extend Redis with new types. **Redis Stack** bundled the open modules: JSON, Search/Query Engine, TimeSeries and probabilistic structures. In Redis 8 these types arrived in the main distribution (plus **vector sets**, a newer type for vector similarity). The **probabilistic** group goes beyond HLL:

| Structure | Answers | Error type |
| --- | --- | --- |
| **Bloom filter** | "Is X in the set?" | False positives, no false negatives |
| **Cuckoo filter** | Same, but supports deletion | False positives |
| **Count-min sketch** | "About how many times did X occur?" | Overestimates |
| **Top-K** | "Which items are most frequent?" | Approximate |
| **t-digest** | Percentiles of a numeric stream | Approximate |

They trade exactness for tiny, bounded memory. System-design context is in [[system-design/probabilistic-data-structures]], and Bloom filters appear again in [[cache-invalidation-stampede]] for cache-penetration protection.

```mermaid
flowchart LR
  Q{"Question"} --> U["How many distinct?"]
  Q --> F["Did user X do Y?"]
  Q --> N["What is near here?"]
  Q --> D["Nested document"]
  U --> HLL["HyperLogLog: 12 KB, 0.81% error"]
  F --> BM["Bitmap: 1 bit per id"]
  N --> GEO["GEO: geohash in sorted set"]
  D --> J["JSON type"]
```

## Example

### Daily active users with bitmaps

```text
127.0.0.1:6379> SETBIT dau:2026-12-07 1001 1
(integer) 0
127.0.0.1:6379> SETBIT dau:2026-12-07 1002 1
(integer) 0
127.0.0.1:6379> SETBIT dau:2026-12-08 1002 1
(integer) 0
127.0.0.1:6379> SETBIT dau:2026-12-08 1003 1
(integer) 0
127.0.0.1:6379> BITCOUNT dau:2026-12-08
(integer) 2
127.0.0.1:6379> BITOP AND active:both dau:2026-12-07 dau:2026-12-08
(integer) 126
127.0.0.1:6379> BITCOUNT active:both
(integer) 1
```

Only user 1002 was active on both days. The `126` returned by `BITOP` is the length in bytes of the resulting string (offset 1003 needs 126 bytes).

### Unique visitors with HyperLogLog

```text
127.0.0.1:6379> PFADD uv:home:2026-12-08 u1 u2 u3 u2
(integer) 1
127.0.0.1:6379> PFADD uv:home:2026-12-07 u3 u4
(integer) 1
127.0.0.1:6379> PFCOUNT uv:home:2026-12-08
(integer) 3
127.0.0.1:6379> PFCOUNT uv:home:2026-12-08 uv:home:2026-12-07
(integer) 4
127.0.0.1:6379> MEMORY USAGE uv:home:2026-12-08
(integer) 96
```

Small HLLs use the sparse encoding, so memory is tiny until many distinct items arrive; the cap is about 12 KB. The merged count (4) is the union cardinality.

### Nearby stores with GEO

```text
127.0.0.1:6379> GEOADD stores 13.361389 38.115556 "palermo" 15.087269 37.502669 "catania"
(integer) 2
127.0.0.1:6379> GEODIST stores palermo catania km
"166.2742"
127.0.0.1:6379> GEOSEARCH stores FROMLONLAT 15 37 BYRADIUS 100 km ASC WITHDIST
1) 1) "catania"
   2) "56.4413"
```

### Updating nested JSON (Redis 8 or Redis Stack)

```text
127.0.0.1:6379> JSON.SET cart:42 $ '{"user":"ada","items":[{"sku":"A1","qty":1}],"total":19.5}'
OK
127.0.0.1:6379> JSON.NUMINCRBY cart:42 $.total 5
"[24.5]"
127.0.0.1:6379> JSON.ARRAPPEND cart:42 $.items '{"sku":"B2","qty":2}'
1) (integer) 2
127.0.0.1:6379> JSON.GET cart:42 $.items[*].sku
"[\"A1\",\"B2\"]"
```

The number in the geo result and the HLL size are illustrative; exact figures depend on the engine version.

## Pitfalls

- **Sparse bitmap offsets.** `SETBIT key 4000000000 1` allocates ~500 MB at once and blocks. Map ids to dense offsets or use another structure.
- **Expecting exact HLL counts.** HLL is accurate to about 0.81% on average; do not use it for billing, inventory or anything needing exact numbers.
- **Trying to remove from an HLL.** There is no delete. For sliding windows, keep one HLL per time bucket and merge the buckets in the window.
- **Longitude/latitude order swapped.** GEO commands take `lon lat`. Swapped values give wrong results or an out-of-range error.
- **Treating GEO as a spatial database.** It has no polygons or indexes beyond the geohash; very large radius searches on huge sets scan many members.
- **Assuming JSON is available everywhere.** It needs Redis Stack, Redis 8 or a module on your engine. Many managed services and Valkey ship it differently or not at all.
- **Storing JSON as a string and patching it from the app.** That is a read-modify-write race; use `JSON.*` path commands, a hash, or a Lua script.
- **Forgetting that `BITOP` on huge keys is O(N) and blocking.**

> **Note:** Redis modules and types differ by license and engine. In Redis 8 the former Stack modules are part of the core download, but Valkey ships its own module set. Always check the module list (`MODULE LIST`) and the docs of your exact engine and version.

## Revision questions

<details>
<summary>How would you count daily active users for 100 million users, and what are the trade-offs between a bitmap, a set and HyperLogLog?</summary>

A bitmap with user id as offset costs 1 bit per possible user (about 12.5 MB for 100M) and gives exact counts and set operations across days, but needs dense ids. A set stores each id (gigabytes) and is exact. HyperLogLog uses at most 12 KB with about 0.81% error and supports union counts, but cannot tell you whether a specific user was active or list members.

</details>

<details>
<summary>How does HyperLogLog estimate cardinality in constant memory?</summary>

Each item is hashed. The structure uses the hash to pick one of 16,384 registers and records, per register, the maximum number of leading zeros seen in the remaining bits. Long runs of zeros are rare, so the maximum is a statistical signal of how many distinct items were hashed. A harmonic mean across registers with bias correction yields the estimate, with a standard error of about 0.81%.

</details>

<details>
<summary>How are Redis GEO commands implemented, and what does that imply?</summary>

A geo key is a sorted set whose scores are 52-bit geohashes of longitude and latitude. So you can use `ZRANGE`, `ZREM` and `ZCARD` on it, adds and lookups are O(log N), and `GEOSEARCH` scans candidate geohash cells and filters by exact distance. It is not a full GIS engine.

</details>

<details>
<summary>What is the problem with SETBIT on a very large offset?</summary>

Redis must grow the underlying string to cover the offset, allocating and zero-filling up to 512 MB in one command, which blocks the server and wastes memory if ids are sparse. Use dense, remapped ids or a different structure.

</details>

<details>
<summary>When would you choose a Bloom filter or count-min sketch over HyperLogLog?</summary>

HLL answers only "how many distinct". A Bloom filter answers membership (maybe present or definitely absent), useful for avoiding useless database lookups. A count-min sketch estimates per-item frequency, and Top-K tracks heavy hitters. All trade accuracy for small fixed memory.

</details>

## Related

- [[redis-data-structures]] for the core types these build on
- [[redis-use-cases]] for counters, leaderboards and other patterns
- [[redis-memory-eviction]] for measuring memory with `MEMORY USAGE`
- [[cache-invalidation-stampede]] for Bloom filters against cache penetration
- [[system-design/probabilistic-data-structures]] for the theory of Bloom filters, HLL and sketches
- [[backend/search-engines]] for full-text and vector search alternatives
