---
title: "Unique ID generation"
summary: "How distributed systems mint unique identifiers: auto-increment, ticket servers, UUID v1 to v8, ULID, KSUID, NanoID, Snowflake, ObjectId and TSID, with sortability, clock-skew and index-locality trade-offs."
parent: null
order: 70
level: intermediate
tags: [system-design, ids, distributed-systems]
updated: 2026-12-09
sources:
  - https://www.rfc-editor.org/rfc/rfc9562
  - https://github.com/ulid/spec
  - https://blog.x.com/engineering/en_us/a/2010/announcing-snowflake
  - https://www.postgresql.org/docs/current/functions-uuid.html
  - https://www.mongodb.com/docs/manual/reference/method/ObjectId/
  - https://code.flickr.net/2010/02/08/ticket-servers-distributed-unique-primary-keys-on-the-cheap/
---

## TL;DR

Every row, message and event needs an **ID** that never collides, even when many servers create IDs at the same time without talking to each other. The main families are database counters (simple, but a bottleneck), random IDs such as UUID v4 (no coordination, but bad for index locality), and time-ordered IDs such as UUID v7, ULID and Snowflake (no coordination and roughly sortable). The hard parts in interviews are clocks, uniqueness guarantees and what the ID leaks.

## Explained simply

### The problem, before any jargon

Every order, message, user and event needs a label that no other record will ever have, so you can find it, link to it and refer to it from other tables. On one database that is easy: the database counts 1, 2, 3. The trouble starts when many servers create records at the same moment. If two shards each count from 1, both produce order 1. If every server instead asks one central counter, that counter becomes a queue everyone waits in and a single machine whose failure stops all writes.

So the real question is: how can many machines invent labels independently, at high speed, without ever producing the same one? And, as a bonus, can those labels also sort by creation time, stay small and fast to index, and avoid revealing things such as how many orders you have?

### The picture to keep in your head

Think of a cloakroom at a big event with several attendants handing out tickets.

- **One central desk with numbered tickets** 1, 2, 3: no two coats get the same ticket, but everyone queues at one desk. That is a database **auto-increment** counter or a **ticket server** (a small service whose only job is handing out numbers).
- **Each attendant invents a long random code**: nobody queues and collisions are practically impossible, but the codes have no order. That is a random **UUID v4** (Universally Unique Identifier, 128 bits, 122 of them random).
- **Each attendant writes the time, their station number and a running count** on the ticket: "10:04:05.123, station 7, ticket 3". Nobody coordinates, two stations can never print the same ticket, and tickets sort by time. That is **Snowflake**, the 64-bit scheme Twitter published in 2010. UUID v7 and ULID follow the same idea with a timestamp followed by random bits instead of a station number.

Why sort order matters: databases usually index keys in a **B-tree**, a sorted structure stored in pages. Keys that increase over time are added at the right-hand edge, so the same few pages stay in memory. Random keys land on random pages all over the tree, causing extra disk reads and **page splits** (a full page being divided in two). That is why time-ordered IDs are much kinder to write-heavy tables.

Where the analogy breaks: wall clocks in computers can jump backwards (for example when time synchronisation corrects them). An attendant whose clock jumps back could reprint an old ticket, and that is the main danger of time-based schemes.

### Step by step: building Snowflake IDs by hand

A Snowflake ID is one 64-bit integer made of four fields, from left to right:

| Bits | Field | Meaning |
| --- | --- | --- |
| 1 | Sign | Always 0, so the number is positive |
| 41 | Timestamp | Milliseconds since a chosen start date (the **epoch**) |
| 10 | Worker ID | Which machine made it: 1,024 possible workers |
| 12 | Sequence | A counter within the same millisecond: 4,096 values, reset every millisecond |

To combine them, shift each field left past the fields to its right: ID = time × 2^22 + worker × 2^12 + sequence (2^22 = 4,194,304 and 2^12 = 4,096). Use tiny values: 1,000 ms after the epoch, worker 7.

1. First ID: time 1,000, worker 7, sequence 0. 1,000 × 4,194,304 = 4,194,304,000. Worker part: 7 × 4,096 = 28,672. Total **4,194,332,672**.
2. Second ID in the same millisecond: sequence becomes 1. Total **4,194,332,673**, one higher.
3. The clock ticks to 1,001: sequence resets to 0. Total **4,198,526,976**. Larger than both previous IDs, so time order is preserved.
4. Worker 8 at time 1,000, sequence 0: **4,194,336,768**. Different from worker 7's IDs at the same moment, because the worker field differs.

| Time (ms) | Worker | Sequence | ID |
| --- | --- | --- | --- |
| 1,000 | 7 | 0 | 4,194,332,672 |
| 1,000 | 7 | 1 | 4,194,332,673 |
| 1,001 | 7 | 0 | 4,198,526,976 |
| 1,000 | 8 | 0 | 4,194,336,768 |

Capacity follows from the field sizes: 4,096 IDs per millisecond means about 4.1 million per second per worker, and 41 bits of milliseconds last about 69.7 years from the epoch.

### The two things that can go wrong

- **The clock goes backwards.** If worker 7's clock jumps from 1,001 back to 1,000 and its sequence restarts at 0, it would issue 4,194,332,672 again: a duplicate. A correct generator remembers the last timestamp it used. If the current time is earlier, it either waits until the clock catches up (for small jumps) or refuses to issue IDs and raises an alert.
- **Two machines share a worker ID.** After autoscaling or a container restart, two machines might both believe they are worker 7. Worker IDs must be handed out by something that guarantees uniqueness, such as a lease in etcd or ZooKeeper, a database row, or a Kubernetes StatefulSet's numbered pods.

A smaller one: more than 4,096 requests in one millisecond. The generator simply waits for the next millisecond.

### The main families in one sentence each

- **Auto-increment**: perfect on one database; breaks with several writers and reveals row counts.
- **Ticket server with ranges**: app servers grab a block of, say, 1,000 numbers at a time and hand them out from memory; a crash wastes the rest of the block, which is fine because IDs need to be unique, not gap-free.
- **UUID v4**: no coordination at all, 128 bits, but random order hurts indexes.
- **UUID v7** (standardised in RFC 9562, May 2024): 48-bit millisecond timestamp then random bits; sortable, works in any UUID column, and PostgreSQL 18 has a built-in `uuidv7()`.
- **ULID**: same timestamp-plus-random idea, written as 26 case-insensitive characters.
- **Snowflake and TSID**: 64-bit, so they fit a `BIGINT` column; need worker IDs.

### How you will use this

- In a design interview, start with the requirements: unique across what, coordination-free or not, sortable, 64 or 128 bits, guessable or not.
- Default for new tables: UUID v7, or Snowflake when you need compact 64-bit keys.
- Send 64-bit IDs to browsers as strings, because JavaScript numbers are exact only up to 2^53.
- Never use a sortable ID as a secret (reset links, API keys); its timestamp is predictable.
- Do not read ID order as true event order across machines; clocks differ by milliseconds.
- Store UUIDs in a native `uuid` or 16-byte binary column, not as 36-character text.

## Core idea

### What we want from an ID

When you design an ID scheme, the requirements are the interview. Ask these first:

- **Uniqueness**: no two entities ever get the same ID. Must it hold across data centres, shards and years?
- **Coordination-free**: can a client or any app server generate IDs offline, without a central service?
- **Sortable by time** (**k-sortable** means roughly sorted): can you order records by ID instead of a separate `created_at` column?
- **Size**: 64 bits fits a `BIGINT` and a JavaScript `BigInt`; 128 bits is a UUID. Smaller IDs make smaller indexes and faster joins.
- **Unguessable**: must a user be unable to enumerate `/orders/1`, `/orders/2`? Sequential IDs leak business volume and enable scraping.
- **Index friendliness**: random keys insert into random places of a **B-tree** index (the usual database index), causing page splits and cache misses. Roughly monotonic keys append to the right edge, which is much cheaper.

### Why not just auto-increment?

A single database `AUTO_INCREMENT` or `SERIAL` column hands out 1, 2, 3 and is perfect on one node. With several writers or shards it breaks: two shards both produce 1. The database is also a single point of failure and a write bottleneck for ID creation, and IDs reveal how many rows exist.

### Family 1: Database-based counters

- **Auto-increment with offsets.** With N database nodes, node `k` starts at `k` and steps by N (MySQL `auto_increment_increment` and `auto_increment_offset`). IDs are unique with no coordination, but adding a node means changing the step, and the order across nodes is not time order.
- **Ticket server (Flickr).** One or two small MySQL servers exist only to issue IDs. A table with a single row is updated with `REPLACE INTO tickets (stub) VALUES ('a')` and `LAST_INSERT_ID()` returns the new counter. Run two servers, one issuing odd and one even IDs, behind a load balancer for availability. Simple and 64-bit, but every ID costs a network hop and the servers are infrastructure you must keep alive.
- **Range allocation (hi/lo, segment).** An app server asks the ticket service for a block of, say, 1000 IDs, then hands them out from memory. This cuts network calls by 1000x. A crash wastes the unused rest of the block, which is fine because IDs only need to be unique, not gapless.
- **Database sequences** (`CREATE SEQUENCE` in PostgreSQL/Oracle) work the same way inside one database. They are not transactional (rolled back transactions leave gaps) so never assume gap-free numbers (invoice numbers need a separate design).

### Family 2: Random IDs

- **UUID v4** (**Universally Unique Identifier**, 128 bits, RFC 9562): 122 random bits plus 6 fixed version/variant bits. Collision probability is negligible (you would need roughly 2^61 IDs for a 50% chance of one collision). No coordination at all. Downsides: 36 characters as text, and random inserts fragment B-tree indexes.
- **NanoID / short random strings.** A configurable-length string over a URL-safe alphabet (default 21 chars, 64 symbols, about 126 bits). Good for public slugs and invite codes. Same randomness trade-offs as v4. Always use a cryptographically secure random source, not `Math.random`.
- **Hash-based IDs.** UUID v3 (MD5) and v5 (SHA-1) hash a namespace plus a name, giving the same ID for the same input. Useful for idempotent imports. UUID v8 is the vendor-defined slot for custom layouts.

### Family 3: Time-ordered IDs

These put a timestamp in the high bits so new IDs sort after old ones, which keeps B-tree inserts mostly at the right edge.

- **UUID v1**: 60-bit timestamp in 100 ns ticks since 1582, a clock sequence and the machine's MAC address. Sortable only after reordering the fields, and the MAC leaks hardware identity. **UUID v6** reorders v1's fields to be sortable (a compatibility bridge).
- **UUID v7** (RFC 9562, May 2024): 48-bit Unix millisecond timestamp, then version bits and random bits (implementations may use part of the random space as a counter for same-millisecond ordering). Standard, sortable, 128-bit, works in any UUID column. PostgreSQL 18 ships a built-in `uuidv7()` function; before that you generate it in the app or an extension.
- **ULID**: 48-bit millisecond timestamp plus 80 random bits, encoded as 26 characters of **Crockford base32** (case-insensitive, no ambiguous letters). The spec defines a monotonic mode that increments the random part when several IDs are made in the same millisecond.
- **KSUID** (Segment): 32-bit timestamp in seconds (custom epoch) plus 128 random bits, 27 characters. Lower time resolution, more randomness.
- **MongoDB ObjectId**: 12 bytes: 4-byte timestamp (seconds), 5-byte per-process random value, 3-byte counter. Generated client-side by drivers.
- **TSID** (time-sorted ID): a 64-bit Snowflake-like value (42-bit ms time, node bits, counter) usually shown as 13 Crockford base32 characters. Fits `BIGINT`.

### Family 4: Snowflake-style

**Snowflake** (Twitter, 2010) builds a 64-bit integer from fields:

| Bits | Field | Notes |
| --- | --- | --- |
| 1 | Sign | Always 0 so the value is positive |
| 41 | Timestamp | Milliseconds since a custom epoch, about 69.7 years of range |
| 10 | Machine ID | 1024 workers (often split 5 datacenter + 5 worker) |
| 12 | Sequence | 4096 IDs per millisecond per worker, resets each ms |

One worker can make 4096 x 1000 = about 4.1 million IDs per second. Variants: **Instagram** (41 bits time, 13 bits logical shard ID, 10 bits sequence, generated inside PostgreSQL via a PL/pgSQL function so the shard is embedded in the ID), **Discord** and **Sonyflake** (Sony: 39-bit time in 10 ms units, 8-bit sequence, 16-bit machine ID, longer lifetime but lower throughput per node).

```mermaid
flowchart LR
  subgraph ID["64-bit Snowflake"]
    A["1 bit: sign"] --> B["41 bits: time ms"] --> C["10 bits: worker"] --> D["12 bits: sequence"]
  end
```

### Clocks: the hard part

Time-based schemes trust the machine clock, and clocks misbehave:

- **Clock goes backwards** (NTP step correction, VM restore, leap second handling). A naive Snowflake would reuse a timestamp and issue duplicates. Standard handling: remember the last timestamp; if `now < last`, either wait until it catches up (for small drifts), keep using `last` and bump the sequence, or refuse to issue IDs and raise an alert.
- **Sequence overflow.** If more than 4096 IDs are requested in one millisecond, spin-wait until the next millisecond.
- **Worker ID assignment.** Two workers with the same machine ID collide. Assign IDs from ZooKeeper, etcd, a database row lease, or the Kubernetes StatefulSet ordinal, and release them when a node dies (but avoid reuse until its clock window has passed).
- **Cross-node order is only approximate.** Clocks differ by milliseconds, so ID order is not a true happens-before order. If you need causality, use logical clocks (see [[consistency-models]]).

## Example

### A Snowflake generator in Python

```python
import threading, time

class Snowflake:
    EPOCH = 1_700_000_000_000  # custom epoch in ms (illustrative)
    WORKER_BITS, SEQ_BITS = 10, 12
    MAX_SEQ = (1 << SEQ_BITS) - 1

    def __init__(self, worker_id: int):
        assert 0 <= worker_id < (1 << self.WORKER_BITS)
        self.worker_id = worker_id
        self.last_ms = -1
        self.seq = 0
        self.lock = threading.Lock()

    def _now(self) -> int:
        return int(time.time() * 1000)

    def next_id(self) -> int:
        with self.lock:
            now = self._now()
            if now < self.last_ms:
                # clock moved backwards: refuse rather than risk duplicates
                raise RuntimeError(f"clock moved back {self.last_ms - now} ms")
            if now == self.last_ms:
                self.seq = (self.seq + 1) & self.MAX_SEQ
                if self.seq == 0:            # sequence exhausted this ms
                    while now <= self.last_ms:
                        now = self._now()   # spin until next ms
            else:
                self.seq = 0
            self.last_ms = now
            return ((now - self.EPOCH) << (self.WORKER_BITS + self.SEQ_BITS)) \
                 | (self.worker_id << self.SEQ_BITS) | self.seq

g = Snowflake(worker_id=7)
a, b = g.next_id(), g.next_id()
print(a, b, b > a)   # two increasing 63-bit integers, then True
```

### UUID v7 in PostgreSQL and TypeScript

```sql
-- PostgreSQL 18 and later has a built-in function
CREATE TABLE orders (
  id uuid PRIMARY KEY DEFAULT uuidv7(),
  total_cents bigint NOT NULL
);
INSERT INTO orders (total_cents) VALUES (1999), (2500);
SELECT id FROM orders ORDER BY id;   -- returns rows in creation order
```

```ts
// Minimal UUID v7 (48-bit ms time + random). Use a maintained library in production.
import { randomBytes } from "node:crypto";
export function uuidv7(): string {
  const b = randomBytes(16);
  const ms = BigInt(Date.now());
  for (let i = 0; i < 6; i++) b[i] = Number((ms >> BigInt(8 * (5 - i))) & 0xffn);
  b[6] = (b[6] & 0x0f) | 0x70; // version 7
  b[8] = (b[8] & 0x3f) | 0x80; // RFC variant
  const h = b.toString("hex");
  return `${h.slice(0,8)}-${h.slice(8,12)}-${h.slice(12,16)}-${h.slice(16,20)}-${h.slice(20)}`;
}
console.log(uuidv7()); // e.g. 0193...-7xxx-8xxx-xxxx (first 12 hex digits grow over time)
```

### Worked estimate

Need 100,000 new IDs per second globally. One Snowflake worker handles about 4.1 million per second, so capacity is not the issue; 1024 workers is far more than needed. The binding constraints are clock safety and worker-ID assignment. With a 41-bit field and a 2026 epoch, the scheme runs until about 2095.

## Comparison of schemes

| Scheme | Size | Coordination | Time-sortable | Index locality | Leaks info | Best for |
| --- | --- | --- | --- | --- | --- | --- |
| Auto-increment | 32/64 bit | DB | Yes | Excellent | Row counts | Single database |
| Ticket server / ranges | 64 bit | Service | Roughly | Excellent | Volume | Moderate scale, simple ops |
| UUID v4 | 128 bit | None | No | Poor | Nothing | Public opaque IDs, low write rate |
| UUID v7 | 128 bit | None | Yes (ms) | Good | Creation time | Default for new systems |
| ULID | 128 bit | None | Yes (ms) | Good | Creation time | Sortable string IDs |
| KSUID | 160 bit | None | Yes (s) | Good | Creation time | Event IDs |
| ObjectId | 96 bit | None | Roughly (s) | Good | Time, process | MongoDB |
| Snowflake / TSID | 64 bit | Worker IDs | Yes (ms) | Excellent | Time, worker | High volume, compact keys |
| NanoID | variable | None | No | Poor | Nothing | Short public codes |

## Pitfalls

- Trusting the clock. Always handle a backwards jump; never silently reissue a timestamp.
- Duplicate worker IDs after autoscaling or container restarts. Lease them and test the failure.
- Using IDs as security tokens. A sortable ID contains a predictable timestamp; use a separate random secret for passwords, reset links and API keys.
- Sending 64-bit integers to JavaScript. `Number` is exact only to 2^53, so serialize Snowflake IDs as strings in JSON.
- Treating ID order as strict event order. It is order of generation by different clocks, not causality.
- Storing UUIDs as `VARCHAR(36)`. Use the native `uuid` type or `BINARY(16)` to halve the index size.
- Using random UUID v4 as a clustered primary key in MySQL InnoDB, where the table itself is the B-tree, producing heavy page splits. Prefer v7 or an integer key.
- Expecting gap-free numbering from sequences. Rollbacks and crashes create gaps.

> **Note:** A common interview answer is "use UUID v7 unless you need 64-bit keys, then use Snowflake". Back it up by naming the clock-skew handling and how worker IDs are assigned.

## Revision questions

<details>
<summary>Why are random UUID v4 primary keys slow for write-heavy tables, and what fixes it?</summary>

Random keys land on random B-tree leaf pages, so each insert may load a cold page, split full pages and evict useful cache. Time-ordered keys (UUID v7, ULID, Snowflake) append near the right edge of the index, keeping the hot pages in memory. Switching to UUID v7 or a Snowflake-style bigint fixes most of it.

</details>

<details>
<summary>Design a 64-bit ID generator for 100k IDs/second across many servers. What bit layout do you choose?</summary>

Use 1 sign bit, 41 bits of millisecond timestamp from a custom epoch, 10 bits for the worker ID and 12 bits for a per-millisecond sequence. One worker can issue 4096 IDs per ms, so capacity is ample. Assign worker IDs via a lease in etcd, ZooKeeper or a database, and handle clock regression by waiting or failing.

</details>

<details>
<summary>What happens if the system clock moves backwards on a Snowflake worker?</summary>

The worker could regenerate a timestamp it already used and, with a reset sequence, issue a duplicate ID. The generator must store the last timestamp and, if the clock is behind, wait for it to catch up for small gaps, or refuse and alert for large gaps. Use NTP slewing instead of stepping and monitor drift.

</details>

<details>
<summary>How does a Flickr-style ticket server avoid being a single point of failure and a bottleneck?</summary>

Run two ticket servers issuing odd and even numbers (increment 2, different offsets), load-balanced, so either can serve if the other dies. To cut load, app servers fetch blocks of IDs (for example 1000) and hand them out locally. Wasted IDs after a crash do not matter because uniqueness is all that is required.

</details>

<details>
<summary>UUID v7 versus ULID: how do they differ and which would you pick?</summary>

Both use a 48-bit millisecond timestamp followed by random bits. UUID v7 is an IETF standard (RFC 9562) that fits native UUID columns and tooling and is 36 characters in text; ULID is 26 Crockford base32 characters with a defined monotonic mode. Pick UUID v7 for database primary keys because of native support; ULID where a shorter, case-insensitive string matters.

</details>

<details>
<summary>Can you use a sortable ID as the user-facing identifier?</summary>

You can, but it exposes creation time and, for Snowflake, worker and rough volume, and sequential IDs enable enumeration attacks unless authorization is checked on every request. For sensitive objects, expose a separate random public ID and keep the sortable one internal.

</details>

## Related

- [[sharding-partitioning]] for embedding a shard ID in the identifier
- [[consistency-models]] for why timestamps do not give true ordering
- [[design-url-shortener]] where ID generation produces the short code
- [[idempotency-exactly-once]] for using IDs as idempotency keys
- [[databases/postgres-indexes-and-json]] for B-tree behaviour
- [[consensus-raft]] for leader election used by lease services
- [[back-of-envelope-estimation]] for capacity maths like IDs per second
